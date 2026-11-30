/**
 * Stepper — Alur pengisian SPK Motor Bekas
 * activeStep: 1 (Preferensi), 2 (Hasil Rekomendasi)
 */
export default function Stepper({ activeStep = 1 }) {
  const steps = [
    { number: 1, title: 'Preferensi', desc: 'Kuesioner AHP' },
    { number: 2, title: 'Hasil Rekomendasi', desc: 'Peringkat & Filter Motor' },
  ];

  return (
    <div className="stepper-wrapper">
      <div className="stepper">
        {steps.map((step, index) => {
          const isDone = activeStep > step.number;
          const isActive = activeStep === step.number;
          return (
            <div
              key={step.number}
              className={`stepper-item ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
            >
              <div className="stepper-circle">
                {isDone ? '✓' : step.number}
              </div>
              <div className="stepper-content">
                <div className="stepper-title">{step.title}</div>
                <div className="stepper-desc">{step.desc}</div>
              </div>
              {index < steps.length - 1 && <div className="stepper-line" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

