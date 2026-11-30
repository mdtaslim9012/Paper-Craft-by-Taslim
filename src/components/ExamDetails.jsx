
export default function ExamDetails({ value, onChange }) {
  const set = (key, val) => onChange({ ...value, [key]: val });

  return (
    <section className="form-section">
      <div className="section-title">
        <span className="section-number">02</span>
        <div>
          <h2>Examination details</h2>
          <p>These details appear below the institution header.</p>
        </div>
      </div>

      <label className="field-label" htmlFor="exam-name">
        Examination name
      </label>
      <input
        id="exam-name"
        className="field"
        value={value.name}
        onChange={e => set("name", e.target.value)}
        placeholder="Annual Examination"
      />

      <div className="field-grid">
        <div>
          <label className="field-label" htmlFor="exam-class">
            Class / Grade
          </label>
          <input
            id="exam-class"
            className="field"
            value={value.className}
            onChange={e => set("className", e.target.value)}
            placeholder="Class 10"
          />
        </div>

        <div>
          <label className="field-label" htmlFor="exam-subject">
            Subject
          </label>
          <input
            id="exam-subject"
            className="field"
            value={value.subject}
            onChange={e => set("subject", e.target.value)}
            placeholder="Mathematics"
          />
        </div>
      </div>

      <div className="field-grid">
        <div>
          <label className="field-label" htmlFor="exam-marks">
            Maximum marks
          </label>
          <input
            id="exam-marks"
            className="field"
            value={value.marks}
            onChange={e => set("marks", e.target.value)}
            placeholder="80"
          />
        </div>

        <div>
          <label className="field-label" htmlFor="exam-duration">
            Duration
          </label>
          <input
            id="exam-duration"
            className="field"
            value={value.duration}
            onChange={e => set("duration", e.target.value)}
            placeholder="3 Hours"
          />
        </div>
      </div>
    </section>
  );
}
