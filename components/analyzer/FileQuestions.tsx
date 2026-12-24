"use client";

import { useState } from "react";
import type { ParseAnswers, ParseQuestion, ProfitBasis, ValueUnit } from "@/lib/analyzer";
import { Field, inputClass } from "./ui";

type Props = {
  questions: ParseQuestion[];
  answers: ParseAnswers;
  onChange: (answers: ParseAnswers) => void;
};

const UNITS: [ValueUnit, string][] = [
  ["currency", "Dollars"],
  ["points", "Points"],
  ["ticks", "Ticks"],
];
const BASES: [ProfitBasis, string][] = [
  ["netOfAllFees", "Yes, commission and all fees"],
  ["netOfCommission", "Commission only, not the other fees"],
  ["gross", "No, it's before commission"],
];

/** Asks about anything the export doesn't settle by itself. */
export function FileQuestions({ questions, answers, onChange }: Props) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {questions.map((question) => {
        if (question.kind === "pointValue") {
          return question.instruments.map((root) => (
            <ContractQuestion
              key={root}
              root={root}
              onSave={(spec) => onChange({ ...answers, contracts: { ...answers.contracts, [root]: spec } })}
            />
          ));
        }
        if (question.kind === "profitBasis") {
          return (
            <Field key={question.kind} id="profit-basis" label="Is commission already taken out of Profit?">
              <select
                id="profit-basis"
                className={inputClass}
                value=""
                onChange={(event) => onChange({ ...answers, profitBasis: event.target.value as ProfitBasis })}
              >
                <option value="" disabled>
                  Choose one
                </option>
                {BASES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          );
        }
        const key = question.kind;
        const label = key === "profitUnit" ? "What is the Profit column in?" : "What are the MAE and MFE columns in?";
        return (
          <Field key={key} id={key} label={label} hint="Your file has no currency symbol, so we can't tell.">
            <select
              id={key}
              aria-describedby={`${key}-hint`}
              className={inputClass}
              value=""
              onChange={(event) => onChange({ ...answers, [key]: event.target.value as ValueUnit })}
            >
              <option value="" disabled>
                Choose one
              </option>
              {UNITS.map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        );
      })}
    </div>
  );
}

function ContractQuestion({
  root,
  onSave,
}: {
  root: string;
  onSave: (spec: { pointValue: number; tickSize: number }) => void;
}) {
  const [pointValue, setPointValue] = useState("");
  const [tickSize, setTickSize] = useState("");
  const spec = { pointValue: Number(pointValue), tickSize: Number(tickSize) };
  const ready = spec.pointValue > 0 && spec.tickSize > 0;
  return (
    <form
      className="grid grid-cols-2 items-end gap-3 sm:col-span-2 sm:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onSave(spec);
      }}
    >
      <Field id={`${root}-point`} label={`${root}: dollars per point`}>
        <input
          id={`${root}-point`}
          inputMode="decimal"
          className={inputClass}
          value={pointValue}
          onChange={(event) => setPointValue(event.target.value)}
        />
      </Field>
      <Field id={`${root}-tick`} label={`${root}: tick size`}>
        <input
          id={`${root}-tick`}
          inputMode="decimal"
          className={inputClass}
          value={tickSize}
          onChange={(event) => setTickSize(event.target.value)}
        />
      </Field>
      <button type="submit" className="btn-secondary px-5 py-2.5 text-sm disabled:opacity-50" disabled={!ready}>
        Save
      </button>
    </form>
  );
}
