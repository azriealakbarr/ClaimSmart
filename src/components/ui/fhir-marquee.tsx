/**
 * FhirMarquee: infinite horizontal ticker of the FHIR R4 resource checks the engines run.
 * Pattern source: Magic UI `Marquee` (docs/DESIGN-RESOURCES.md). Two identical groups slide by
 * `translate3d(-50%)` on the compositor; hover pauses the loop, and reduced motion stops it and
 * wraps the first group instead. The duplicate group is hidden from assistive technology.
 */
import React from "react";

const FHIR_CHECKS = [
  { resource: "Condition", rule: "ICD-10 R57.1" },
  { resource: "Observation", rule: "LOINC 8480-6" },
  { resource: "Composition", rule: "Negation Lexicon" },
  { resource: "MedicationRequest", rule: "HIRA DUR" },
  { resource: "Encounter", rule: "Cross-Facility Overlap" },
  { resource: "Patient", rule: "Salted SHA-256" },
  { resource: "Procedure", rule: "Fluid Bolus Volume" },
  { resource: "Claim", rule: "DRG Tariff Variance" },
] as const;

export function FhirMarquee() {
  return (
    <div className="fhir-marquee">
      <div className="fhir-marquee-shift">
        <div className="fhir-marquee-track">
          {[0, 1].map((copy) => (
            <ul
              key={copy}
              className="fhir-marquee-group"
              aria-label={copy === 0 ? "FHIR R4 resource checks run on every claim" : undefined}
              aria-hidden={copy === 1 ? true : undefined}
            >
              {FHIR_CHECKS.map((check) => (
                <li key={check.resource} className="fhir-marquee-item">
                  <span className="fhir-marquee-resource">{check.resource}</span>
                  <span className="fhir-marquee-dot" aria-hidden="true" />
                  <span>{check.rule}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}
