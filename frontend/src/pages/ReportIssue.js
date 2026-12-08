// pages/ReportIssue.js
// Smart report form: AI triage suggestions, duplicate detection,
// GPS + reverse geocoding, drag-and-drop photo, and draft autosave.
import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  MapPin, Upload, XCircle, CheckCircle, AlertCircle, Sparkles,
  Copy, Loader2, ThumbsUp,
} from "lucide-react";
import { issuesAPI, aiAPI } from "../utils/api";
import { CATEGORIES } from "../utils/constants";
import LocationPicker from "../components/common/LocationPicker";
import PriorityBadge from "../components/common/PriorityBadge";

const DRAFT_KEY = "civicsync-report-draft";
const EMPTY = { title: "", description: "", category: "Road", location: "", latitude: null, longitude: null };
const inputCls = "w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base";

const loadDraft = () => {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}") };
  } catch {
    return EMPTY;
  }
};

export default function ReportIssue({ onSuccess }) {
  const [formData, setFormData] = useState(loadDraft);
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [duplicates, setDuplicates] = useState([]);
  const [locating, setLocating] = useState(false);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [votedIds, setVotedIds] = useState([]);
  const fileInputRef = useRef(null);


  const set = (patch) => setFormData((f) => ({ ...f, ...patch }));

  // Autosave draft so a dropped connection / accidental refresh never loses a report
  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(formData));
  }, [formData]);

  // Debounced AI analysis + duplicate check whenever the text settles
  useEffect(() => {
    const text = `${formData.title} ${formData.description}`.trim();
    if (text.length < 15) {
      setAnalysis(null);
      setDuplicates([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setAnalyzing(true);
      const draft = { ...formData };

      // Duplicates are instant (local); don't make them wait for the slower LLM call.
      aiAPI.duplicates(draft)
        .then(async (res) => { if (!cancelled && res.ok) setDuplicates((await res.json()).duplicates); })
        .catch(() => {});

      try {
        const aRes = await aiAPI.analyze(draft);
        if (cancelled) return;
        if (aRes.ok) {
          const { analysis: a } = await aRes.json();
          setAnalysis(a);
          // Auto-pick category unless the user chose one themselves
          if (!categoryTouched && a.categoryConfidence >= 0.6) {
            setFormData((f) => ({ ...f, category: a.category }));
          }
        }
      } catch {
        /* AI is an enhancement; the form works without it */
      } finally {
        if (!cancelled) setAnalyzing(false);
      }
    }, 900);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.title, formData.description, formData.location, formData.latitude, formData.longitude]);

  // Shrink big phone photos in the browser before upload (max 1600px, JPEG 82%).
  // A 4 MB photo becomes ~300 KB, so submitting is several times faster.
  const compressImage = (file) =>
    new Promise((resolve) => {
      if (file.size < 400 * 1024 || file.type === "image/gif") return resolve(file);
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => resolve(blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : file),
          "image/jpeg",
          0.82
        );
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });

  const attachImage = useCallback(async (original) => {
    if (!original) return;
    if (!original.type.startsWith("image/")) return setError("Please choose an image file");
    if (original.size > 15 * 1024 * 1024) return setError("Image is too large (max 15MB)");
    const file = await compressImage(original);
    setImage(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
    setError("");
  }, []);

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Reverse-geocode (OpenStreetMap Nominatim, free) and fill the address if still empty
  const fillAddress = async (lat, lng) => {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`);
      const j = await r.json();
      setFormData((f) => (f.location.trim() ? f : { ...f, location: j.display_name?.split(",").slice(0, 4).join(",") || f.location }));
    } catch {
      /* coordinates are enough; address is a nicety */
    }
  };

  const pickOnMap = (lat, lng) => {
    set({ latitude: lat, longitude: lng });
    fillAddress(lat, lng);
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) return setError("Geolocation is not supported by your browser");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        set({ latitude: coords.latitude, longitude: coords.longitude });
        setError("");
        await fillAddress(coords.latitude, coords.longitude);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError("Could not get your location. Please enter it manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!formData.title.trim()) return setError("Please enter a title");
    if (!formData.description.trim()) return setError("Please enter a description");
    if (!formData.location.trim()) return setError("Please enter a location");

    setError("");
    setLoading(true);
    const body = new FormData();
    body.append("title", formData.title.trim());
    body.append("description", formData.description.trim());
    body.append("category", formData.category);
    body.append("location", formData.location.trim());
    if (formData.latitude) body.append("latitude", formData.latitude);
    if (formData.longitude) body.append("longitude", formData.longitude);
    if (image) body.append("image", image);

    try {
      const response = await issuesAPI.create(body);
      if (response.ok) {
        localStorage.removeItem(DRAFT_KEY);
        onSuccess();
      } else {
        const data = await response.json();
        setError(data.error || "Failed to submit issue");
      }
    } catch {
      setError("Network error. Your draft is saved - please try again.");
    } finally {
      setLoading(false);
    }
  };

  const voteInstead = async (id) => {
    try {
      const res = await issuesAPI.vote(id);
      // 400 = "already voted" - treat as done too
      if (res.ok || res.status === 400) setVotedIds((v) => [...v, id]);
    } catch {
      setError("Couldn't record your vote. Please try again.");
    }
  };

  const clearDraft = () => {
    setFormData(EMPTY);
    setCategoryTouched(false);
    setAnalysis(null);
    setDuplicates([]);
    removeImage();
    localStorage.removeItem(DRAFT_KEY);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm p-4 sm:p-8 relative" noValidate aria-busy={loading}>
        {loading && (
          <div className="fixed inset-0 z-50 bg-white bg-opacity-90 flex flex-col items-center justify-center text-center p-6" role="status" aria-live="polite">
            <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
            <p className="mt-4 font-semibold text-gray-900">{image ? "Uploading photo and saving your report..." : "Saving your report..."}</p>
            <p className="text-sm text-gray-600 mt-1">Please keep this page open.</p>
            <div className="skeleton h-2 w-48 mt-5 rounded-full" style={{ background: "#c7d2fe" }} aria-hidden="true" />
          </div>
        )}
        <div className="flex items-start justify-between gap-3 mb-2">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Report a New Issue</h2>
          {(formData.title || formData.description) && (
            <button type="button" onClick={clearDraft} className="text-sm text-gray-500 hover:text-red-600 whitespace-nowrap">
              Clear draft
            </button>
          )}
        </div>
        <p className="text-gray-600 mb-6 text-sm sm:text-base">
          Describe the problem and our AI will suggest a category, flag urgency and warn you if it's already been reported.
        </p>

        <div className="space-y-6">
          {/* Title */}
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">Issue Title *</label>
            <input id="title" type="text" value={formData.title} onChange={(e) => set({ title: e.target.value })}
              className={inputCls} placeholder="e.g., Broken streetlight on Main Street" maxLength={100} />
            <div className="flex justify-between mt-1 text-xs text-gray-500">
              <span>{formData.title.length}/100</span>
              {analysis?.suggestedTitle && analysis.suggestedTitle !== formData.title && (
                <button type="button" onClick={() => set({ title: analysis.suggestedTitle })} className="text-indigo-600 hover:underline text-left">
                  Use AI title: "{analysis.suggestedTitle}"
                </button>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">Detailed Description *</label>
            <textarea id="description" value={formData.description} onChange={(e) => set({ description: e.target.value })}
              rows={4} className={`${inputCls} resize-none`} maxLength={500}
              placeholder="What's wrong, how long has it been like this, and who is affected?" />
            <p className="text-xs text-gray-500 mt-1">{formData.description.length}/500</p>
          </div>

          {/* AI assistant panel */}
          {(analyzing || analysis) && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4" aria-live="polite">
              <div className="flex items-center text-sm font-semibold text-indigo-900 mb-2">
                {analyzing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
                {analyzing && !analysis ? "AI is reading your report..." : "AI assistant"}
              </div>
              {analysis && (
                <div className="space-y-2 text-sm text-gray-700">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Suggested priority:</span>
                    <PriorityBadge priority={analysis.priority} score={analysis.urgencyScore} />
                    <span className="text-gray-400 hidden sm:inline">&bull;</span>
                    <span>Category: <strong>{analysis.category}</strong> ({Math.round(analysis.categoryConfidence * 100)}% sure)</span>
                    {formData.category !== analysis.category && (
                      <button type="button" onClick={() => { set({ category: analysis.category }); setCategoryTouched(true); }} className="text-indigo-600 hover:underline">
                        Apply
                      </button>
                    )}
                  </div>
                  {analysis.warnings?.length > 0 && (
                    <ul className="bg-yellow-50 border border-yellow-200 text-yellow-900 rounded-lg p-2 text-xs space-y-1">
                      {analysis.warnings.map((w, i) => <li key={i}>&#9888; {w}</li>)}
                    </ul>
                  )}
                  {analysis.reasons?.length > 0 && <p className="text-gray-600">Why: {analysis.reasons.join(" · ")}</p>}
                  <p className="text-xs text-gray-400">{analysis.source === "heuristic" ? "Analysed by built-in smart rules (free, offline)" : `Analysed by ${analysis.source === "gemini" ? "Gemini" : "Claude"}`}</p>
                </div>
              )}
            </div>
          )}

          {/* Duplicate warning */}
          {duplicates.length > 0 && (
            <div className="rounded-xl border border-yellow-300 bg-yellow-50 p-4" role="alert">
              <div className="flex items-center text-sm font-semibold text-yellow-900 mb-2">
                <Copy className="h-4 w-4 mr-2" /> Similar issues already reported
              </div>
              <p className="text-sm text-yellow-800 mb-3">Upvoting an existing report raises its priority faster than a duplicate would.</p>
              <ul className="space-y-2">
                {duplicates.map((d) => (
                  <li key={d.id} className="bg-white rounded-lg p-3 text-sm flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 truncate">{d.title}</p>
                      <p className="text-gray-500 text-xs truncate">
                        {d.location} · {d.status} · {Math.round(d.similarity * 100)}% match
                        {d.distanceMeters != null && ` · ${d.distanceMeters}m away`}
                      </p>
                    </div>
                    <button type="button" onClick={() => voteInstead(d.id)} disabled={votedIds.includes(d.id)}
                      className={`flex items-center text-xs flex-shrink-0 px-3 py-2 rounded-lg font-medium ${votedIds.includes(d.id) ? "bg-green-100 text-green-700" : "bg-blue-600 text-white hover:bg-blue-700"}`}>
                      <ThumbsUp className="h-3 w-3 mr-1" />{votedIds.includes(d.id) ? "Voted" : `Vote (${d.voteCount})`}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-yellow-700 mt-3">Not the same problem? Just keep going and submit.</p>
            </div>
          )}

          {/* Category */}
          <fieldset>
            <legend className="block text-sm font-medium text-gray-700 mb-2">Category *</legend>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {CATEGORIES.map((cat) => (
                <button type="button" key={cat} aria-pressed={formData.category === cat}
                  onClick={() => { set({ category: cat }); setCategoryTouched(true); }}
                  className={`px-4 py-3 rounded-lg border-2 transition ${formData.category === cat ? "border-blue-500 bg-blue-50 text-blue-700 font-medium" : "border-gray-200 hover:border-gray-300"}`}>
                  {cat}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Location */}
          <div>
            <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-2">Location *</label>
            <div className="flex gap-2">
              <input id="location" type="text" value={formData.location} onChange={(e) => set({ location: e.target.value })}
                className={`${inputCls} flex-1 min-w-0`} placeholder="e.g., Sector 15, Near Central Park" />
              <button type="button" onClick={getCurrentLocation} disabled={locating} aria-label="Use my current location"
                className="px-4 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition disabled:opacity-60">
                {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <MapPin className="h-5 w-5" />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2 mb-1">Or tap the map to drop a pin exactly where the problem is:</p>
            <LocationPicker latitude={formData.latitude} longitude={formData.longitude} onPick={pickOnMap} />
            {formData.latitude && formData.longitude && (
              <p className="text-xs text-green-600 mt-1 flex items-center">
                <CheckCircle className="h-3 w-3 mr-1" />
                GPS captured: {Number(formData.latitude).toFixed(5)}, {Number(formData.longitude).toFixed(5)}
              </p>
            )}
          </div>

          {/* Image */}
          <div>
            <span className="block text-sm font-medium text-gray-700 mb-2">Photo (Optional)</span>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); attachImage(e.dataTransfer.files[0]); }}
              className={`border-2 border-dashed rounded-lg p-4 sm:p-6 text-center transition ${dragging ? "border-blue-500 bg-blue-50" : "border-gray-300"}`}>
              {imagePreview ? (
                <div className="relative inline-block max-w-full">
                  <img src={imagePreview} alt="Preview of attached issue" className="max-h-64 max-w-full mx-auto rounded-lg" />
                  <button type="button" onClick={removeImage} aria-label="Remove photo"
                    className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600 shadow-lg">
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>
              ) : (
                <div>
                  <Upload className="h-10 w-10 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600 mb-1 text-sm">Drag a photo here, or</p>
                  <input ref={fileInputRef} type="file" accept="image/*" capture="environment"
                    onChange={(e) => attachImage(e.target.files[0])} className="hidden" />
                  <button type="button" onClick={() => fileInputRef.current?.click()}
                    className="mt-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition">
                    Take / Choose Photo
                  </button>
                  <p className="text-xs text-gray-500 mt-2">PNG, JPG, GIF up to 5MB</p>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-lg flex items-center space-x-2" role="alert">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3.5 px-4 rounded-lg hover:from-blue-700 hover:to-indigo-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-lg">
            {loading ? (
              <span className="flex items-center justify-center"><Loader2 className="h-5 w-5 animate-spin mr-2" />Submitting...</span>
            ) : "Submit Issue Report"}
          </button>
        </div>
      </form>
    </div>
  );
}
