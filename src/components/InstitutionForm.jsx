import { ImagePlus, X } from "lucide-react";

export default function InstitutionForm({ value, onChange }) {
  const set = (key, val) => onChange({ ...value, [key]: val });

  function chooseLogo(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      window.alert("Please choose an image file for the institution logo.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      window.alert("Logo must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set("logo", String(reader.result));
    reader.onerror = () => window.alert("Could not read this logo file.");
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  return (
    <section className="form-section">
      <div className="section-title">
        <span className="section-number">01</span>
        <div><h2>Institution details</h2><p>Enter the details shown in the paper header.</p></div>
      </div>
      <label className="field-label" htmlFor="institution-name">Institution name</label>
      <input id="institution-name" className="field" value={value.name} onChange={e => set("name", e.target.value)} placeholder="e.g. S.A.H. GROUP OF INSTITUTIONS" />
      <label className="field-label" htmlFor="institution-address">Address</label>
      <textarea id="institution-address" className="field" rows="2" value={value.address} onChange={e => set("address", e.target.value)} placeholder="Institution address" />
      <label className="field-label" htmlFor="institution-session">Academic session</label>
      <input id="institution-session" className="field" value={value.session} onChange={e => set("session", e.target.value)} placeholder="2026–27" />
      <label className="field-label">Institution logo <span className="optional">Optional</span></label>
      <div className="logo-upload">
        {value.logo ? <img src={value.logo} alt="Institution logo preview" /> : <div className="logo-placeholder"><ImagePlus size={20}/><span>No logo selected</span></div>}
        <div className="logo-actions">
          <label className="button button-light upload-label" htmlFor="logo-file">Choose logo</label>
          <input id="logo-file" type="file" accept="image/png,image/jpeg,image/gif,image/bmp" onChange={chooseLogo} hidden />
          {value.logo && <button type="button" className="icon-button danger" title="Remove logo" onClick={() => set("logo", "")}><X size={16}/></button>}
          <small>PNG, JPG or SVG image · max 5 MB</small>
        </div>
      </div>
    </section>
  );
}