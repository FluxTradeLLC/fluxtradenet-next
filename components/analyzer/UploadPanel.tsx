"use client";

import { useRef, useState } from "react";
import type { UploadedFile } from "@/lib/analyzer";
import { randomSample } from "@/lib/analyzer/random-sample";
import { cardClass } from "./ui";

type Props = {
  files: UploadedFile[];
  isSample: boolean;
  onAdd: (files: UploadedFile[]) => void;
  onSample: (file: UploadedFile) => void;
  onClear: () => void;
};

export function UploadPanel({ files, isSample, onAdd, onSample, onClear }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(list: FileList | null) {
    if (!list || list.length === 0) return;
    setError(null);
    try {
      onAdd(await Promise.all([...list].map(async (file) => ({ name: file.name, text: await file.text() }))));
    } catch {
      setError("That file couldn't be opened. Close it in any other program and try again.");
    }
  }

  function loadSample() {
    setError(null);
    onSample({ name: "Random sample data (made up)", text: randomSample() });
  }

  return (
    <div
      className={`${cardClass} border-dashed text-center ${dragging ? "border-flux-green" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        void add(event.dataTransfer.files);
      }}
    >
      <p className="font-semibold text-white">
        {files.length === 0 ? "Drop your NinjaTrader 8 trade export here" : "Add more exports, or start over"}
      </p>
      <p className="mt-1 text-sm text-muted">One CSV, or one for each day. Your trades stay in this browser unless you buy a report.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn-primary px-6 py-3 text-sm" onClick={() => input.current?.click()}>
          {files.length === 0 ? "Choose CSV files" : "Add files"}
        </button>
        {files.length === 0 || isSample ? (
          <button type="button" className="btn-secondary px-6 py-3 text-sm" onClick={loadSample}>
            {isSample ? "Try another sample" : "Try sample data"}
          </button>
        ) : null}
        {files.length === 0 ? null : (
          <button type="button" className="btn-secondary px-6 py-3 text-sm" onClick={onClear}>
            Start over
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="NinjaTrader CSV files"
        onChange={(event) => {
          void add(event.target.files);
          // Lets the same file be chosen again.
          event.target.value = "";
        }}
      />
      {files.length > 0 ? (
        <ul className="mt-5 space-y-1 text-sm text-muted">
          {files.map((file) => (
            <li key={file.name}>{file.name}</li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 text-sm text-amber-200">
          {error}
        </p>
      ) : null}
    </div>
  );
}
