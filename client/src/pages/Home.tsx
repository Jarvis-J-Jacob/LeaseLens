import { useEffect, useRef, useState } from "react";
import { Camera, Check, Copy, Loader2, Upload } from "lucide-react";
import CounterAgreement from "@/components/CounterAgreement";
import FurnitureResult from "@/components/FurnitureResult";
import FurnitureScan from "@/components/FurnitureScan";
import MoveOut from "@/components/MoveOut";
import Ratings from "@/pages/Ratings";
import RiskCard from "@/components/RiskCard";
import ScoreSeal from "@/components/ScoreSeal";
import {
  copyText,
  extractPdfText,
  imageToDataUrl,
  LANGUAGE_LABEL,
  questionsMessage,
  scoreBand,
  sortRisks,
  type AnalysisResult,
  type Language,
  type Translation,
} from "@/lib/lease";
import {
  compareList,
  loadMoveIn,
  makeReportId,
  photoToDataUrl,
  saveMoveIn,
  SAMPLE_PHOTOS,
  type CounterClause,
  type MoveInReport,
  type FurnitureItem,
  type Photo,
  type Row,
} from "@/lib/furniture";
import { trpc } from "@/lib/trpc";

type View = "input" | "loading" | "result" | "furniture" | "furnitureResult" | "counter" | "moveOut" | "ratings";

const AI_ERROR = "Something went wrong. Please try again.";
const NO_INTERNET = "No internet connection. Check your connection and try again.";
const SLOW_ERROR_MS = 40_000;

/** Show the right message for a failed AI call. */
function errorText(error: unknown): string {
  if (typeof navigator !== "undefined" && !navigator.onLine) return NO_INTERNET;
  const code = (error as { data?: { code?: string } } | null)?.data?.code;
  if (code === "TOO_MANY_REQUESTS") return "Too many checks. Wait one minute.";
  return AI_ERROR;
}

export default function Home() {
  const utils = trpc.useUtils();
  const analyze = trpc.lease.analyze.useMutation();
  const translate = trpc.lease.translate.useMutation();
  const readImage = trpc.lease.readImage.useMutation();
  const scan = trpc.lease.scanPhotos.useMutation();
  const counter = trpc.lease.counterClauses.useMutation();
  const furnitureListQuery = trpc.lease.furnitureList.useMutation();

  const [view, setView] = useState<View>("input");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [fileNote, setFileNote] = useState("");
  const [busyFile, setBusyFile] = useState(false);
  const [busySample, setBusySample] = useState(false);

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [source, setSource] = useState<"sample" | "live">("live");
  const [language, setLanguage] = useState<Language>("en");
  const [translations, setTranslations] = useState<Partial<Record<Language, Translation>>>({});
  const [translateError, setTranslateError] = useState("");
  const [copiedAll, setCopiedAll] = useState(false);

  const [furnitureList, setFurnitureList] = useState<FurnitureItem[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [samplePhotos, setSamplePhotos] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [changes, setChanges] = useState<CounterClause[]>([]);
  const [reportId, setReportId] = useState("");
  const [moveInReport, setMoveInReport] = useState<MoveInReport | null>(() => loadMoveIn());
  const [reportAt, setReportAt] = useState(0);
  const [furnitureError, setFurnitureError] = useState("");
  const [busyPhotos, setBusyPhotos] = useState(false);
  const [counterBusy, setCounterBusy] = useState(false);

  const requested = useRef<Set<Language>>(new Set());
  const resultTop = useRef<HTMLDivElement | null>(null);

  function runCheck(value?: string) {
    const clean = (value ?? text).trim();
    if (!clean) {
      setError("Paste your agreement or try the sample.");
      return;
    }
    if (clean.length < 100) {
      setError("This text is too short to be an agreement.");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(NO_INTERNET);
      return;
    }
    setError("");
    setView("loading");
    const timer = window.setTimeout(() => {
      setView("input");
      setError(AI_ERROR);
    }, SLOW_ERROR_MS);
    analyze.mutate(
      { text: clean },
      {
        onSuccess: data => {
          window.clearTimeout(timer);
          setResult({ ...data.analysis, risks: sortRisks(data.analysis.risks) });
          setSource(data.source);
          setTranslations(data.analysis.translations ?? {});
          setLanguage("en");
          requested.current = new Set();
          setTranslateError("");
          setView("result");
          window.setTimeout(() => resultTop.current?.scrollIntoView({ block: "start" }), 60);
        },
        onError: error => {
          window.clearTimeout(timer);
          setView("input");
          setError(errorText(error));
        },
      }
    );
  }

  async function loadSample() {
    setError("");
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(NO_INTERNET);
      return;
    }
    setBusySample(true);
    try {
      const { text: sample } = await Promise.race([
        utils.lease.sampleText.fetch(),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("TIMEOUT")), 15000)),
      ]);
      setText(sample);
      setFileNote("");
      runCheck(sample);
    } catch {
      setError(typeof navigator !== "undefined" && !navigator.onLine ? NO_INTERNET : AI_ERROR);
    } finally {
      setBusySample(false);
    }
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setFileNote("");
    setBusyFile(true);
    try {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (isPdf) {
        const extracted = await extractPdfText(file);
        if (extracted.trim().length < 100) {
          setError("This PDF has no readable text. Upload a photo or paste the text.");
        } else {
          setText(extracted);
          setFileNote(`${file.name} · text read from the PDF`);
        }
      } else if (file.type.startsWith("image/")) {
        const dataUrl = await imageToDataUrl(file);
        const { text: read } = await readImage.mutateAsync({ dataUrl });
        setText(read);
        setFileNote(`${file.name} · text read from the photo`);
      } else {
        setError("Upload a PDF file or a photo of the agreement.");
      }
    } catch {
      setError("We could not read this file. Paste the text instead.");
    } finally {
      setBusyFile(false);
    }
  }

  // Translate a live result one time for each selected language. The sample already has all 3.
  useEffect(() => {
    if (!result || language === "en" || translations[language]) return;
    if (requested.current.has(language)) return;
    const target = language;
    requested.current.add(target);
    setTranslateError("");
    void (async () => {
      try {
        const data = await translate.mutateAsync({
          analysis: {
            lease_score: result.lease_score,
            summary: result.summary,
            risks: result.risks,
          },
          language: target,
        });
        setTranslations(prev => ({ ...prev, [target]: data }));
      } catch {
        requested.current.delete(target);
        setTranslateError("Could not translate. Please try again.");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, result, translations]);
  function reset() {
    setView("input");
    setResult(null);
    setTranslations({});
    setLanguage("en");
    setError("");
    setFileNote("");
    setText("");
    setCopiedAll(false);
    window.scrollTo({ top: 0 });
  }

  const translation = language !== "en" ? translations[language] : undefined;
  const shownRisks = result
    ? result.risks.map((item, index) => ({ ...item, ...(translation?.risks[index] ?? {}) }))
    : [];
  const summary = translation?.summary || result?.summary || "";
  const band = result ? scoreBand(result.lease_score) : null;

  async function copyAll() {
    const ok = await copyText(questionsMessage(shownRisks));
    if (!ok) return;
    setCopiedAll(true);
    window.setTimeout(() => setCopiedAll(false), 1800);
  }

  async function openScan() {
    if (!result) return;
    setView("furniture");
    setPhotos([]);
    setRows([]);
    setChanges([]);
    setSamplePhotos(false);
    setFurnitureError("");
    try {
      const { items } = await furnitureListQuery.mutateAsync({ text: text.trim() });
      setFurnitureList(items);
    } catch {
      setFurnitureError("We could not read the furniture list. Add the items yourself.");
    }
  }

  function loadSamplePhotos() {
    setPhotos(SAMPLE_PHOTOS.map(preview => ({ preview })));
    setSamplePhotos(true);
    setFurnitureError("");
  }

  async function addPhotos(files: FileList) {
    setFurnitureError("");
    setBusyPhotos(true);
    const room = 10 - photos.length;
    const next: Photo[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      try {
        const dataUrl = await photoToDataUrl(file);
        next.push({ preview: dataUrl, dataUrl, takenAt: Date.now() });
      } catch {
        setFurnitureError("We could not read this photo. Try a clearer photo.");
      }
    }
    if (next.length > 0) {
      setPhotos(current => [...current, ...next].slice(0, 10));
      setSamplePhotos(false);
    }
    setBusyPhotos(false);
  }

  function checkFurniture() {
    setFurnitureError("");
    scan.mutate(
      {
        photos: photos.map(photo => photo.dataUrl ?? "").filter(Boolean),
        list: furnitureList,
        sample: samplePhotos,
      },
      {
        onSuccess: data => {
          const nextRows = compareList(furnitureList, data.items);
          if (nextRows.length > 0 && nextRows.every(row => row.notSeen)) {
            setFurnitureError("We found no furniture in these photos. Take a photo that shows the furniture.");
            return;
          }
          const id = reportId || makeReportId();
          const at = reportAt || Date.now();
          const times = photos.map(photo => photo.takenAt ?? at);
          setRows(nextRows);
          setReportId(id);
          setReportAt(at);
          const saved = {
            reportId: id,
            createdAt: at,
            rows: nextRows,
            photos: photos.map(photo => photo.preview),
            photoTimes: times,
          };
          saveMoveIn(saved);
          setMoveInReport(saved);
          setView("furnitureResult");
          window.scrollTo({ top: 0 });
        },
        onError: error => {
          const code = (error as { data?: { code?: string } } | null)?.data?.code;
          setFurnitureError(
            code === "TOO_MANY_REQUESTS"
              ? "Too many checks. Wait one minute."
              : "We could not read this photo. Try a clearer photo."
          );
        },
      }
    );
  }

  async function startSampleMoveIn() {
    setFurnitureError("");
    try {
      const { text: sample } = await utils.lease.sampleText.fetch();
      const { items } = await furnitureListQuery.mutateAsync({ text: sample });
      const at = Date.now();
      const sampleList: Photo[] = SAMPLE_PHOTOS.map(url => ({ preview: url, takenAt: at }));
      const scanData = await scan.mutateAsync({
        photos: sampleList.map(photo => photo.dataUrl ?? "").filter(Boolean),
        list: items,
        sample: true,
      });
      const nextRows = compareList(items, scanData.items);
      const id = makeReportId();
      const saved = {
        reportId: id,
        createdAt: at,
        rows: nextRows,
        photos: sampleList.map(photo => photo.preview),
        photoTimes: sampleList.map(() => at),
      };
      saveMoveIn(saved);
      setMoveInReport(saved);
      setView("moveOut");
    } catch (err) {
      setError(errorText(err));
    }
  }
  function makeCounter() {
    if (!result) return;
    setFurnitureError("");
    setCounterBusy(true);
    counter.mutate(
      {
        risks: result.risks
          .filter(item => item.risk !== "Low")
          .map(item => ({ clause: item.clause, risk: item.risk, safer_text: item.safer_text ?? "" })),
        sample: source === "sample",
      },
      {
        onSuccess: data => {
          setChanges(data.items);
          setView("counter");
          window.scrollTo({ top: 0 });
        },
        onError: error => setFurnitureError(errorText(error)),
        onSettled: () => setCounterBusy(false),
      }
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-md items-center justify-between px-5 py-3 lg:max-w-[1100px]">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="LeaseLens logo" width={28} height={28} className="h-7 w-7 shrink-0" />
            <div>
            <p className="font-display text-[1.3rem] leading-none font-semibold tracking-tight text-ink">
              LeaseLens
            </p>
            <p className="mt-1 text-[13px] text-ink-soft">Know what you sign. Get your deposit back.</p>
            </div>
          </div>
          {view === "result" && (
            <button
              type="button"
              onClick={reset}
              className="min-h-11 rounded-md px-3 text-sm font-medium text-teal"
            >
              New check
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 lg:max-w-[1100px]">
        {view === "input" && (
          <section className="px-5 pt-6 pb-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:items-start lg:gap-12 lg:pt-12 lg:pb-12">
            <div>
            <h1 className="font-display text-[1.7rem] leading-[1.15] font-semibold text-ink">
              Is your rental agreement fair?
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
              Paste the agreement. We show each risky clause in plain words, with the question to ask
              your landlord.
            </p>

            <ul className="hidden lg:mt-10 lg:block lg:space-y-5">
              <li>
                <p className="font-display text-[15px] font-semibold text-ink">Sign</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Check the agreement before you pay any deposit.
                </p>
              </li>
              <li>
                <p className="font-display text-[15px] font-semibold text-ink">Move in</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Photograph the flat and list every missing or damaged item.
                </p>
              </li>
              <li>
                <p className="font-display text-[15px] font-semibold text-ink">Move out</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Compare the new photos and show what was already there.
                </p>
              </li>
            </ul>
            </div>

            <div className="lg:rounded-lg lg:border lg:border-line lg:bg-sheet lg:p-6">
            <label htmlFor="agreement" className="field-label mt-6 block">
              Rental agreement text
            </label>
            <textarea
              id="agreement"
              rows={9}
              value={text}
              onChange={event => {
                setText(event.target.value);
                if (error) setError("");
              }}
              placeholder="Paste the full text of your rental agreement here..."
              className="mt-2 w-full resize-y rounded-md border border-input bg-sheet p-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-soft/70"
            />

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <label className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-sheet px-3 text-sm font-medium text-ink">
                {busyFile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {busyFile ? "Reading file..." : "Upload PDF or photo"}
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  className="sr-only"
                  onChange={onFile}
                  disabled={busyFile}
                />
              </label>
              {fileNote && <span className="text-xs text-ink-soft">{fileNote}</span>}
            </div>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-md border border-risk-high/30 bg-risk-high/5 px-3 py-2 text-sm text-risk-high"
              >
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={() => runCheck()}
              className="mt-5 min-h-12 w-full rounded-md bg-teal px-4 text-base font-semibold text-white transition-colors duration-200 hover:bg-teal-deep"
            >
              Check my agreement
            </button>
            <button
              type="button"
              onClick={loadSample}
              disabled={busySample}
              className="mt-2 min-h-11 w-full text-sm font-medium text-teal underline decoration-teal/40 underline-offset-4"
            >
              {busySample ? "Loading the sample..." : "Try a sample agreement"}
            </button>

            <button
              type="button"
              onClick={() => setView("ratings")}
              className="mt-5 w-full rounded-md border border-dashed border-line bg-sheet px-4 py-3 text-left"
            >
              <span className="block text-[13px] font-semibold text-ink">
                Check a PG before you sign
              </span>
              <span className="mt-1 block text-[12px] leading-relaxed text-ink-soft">
                Ratings from real move-out reports: the stars, the deposit that came back and the damage
                that was already there.
              </span>
            </button>

            <p className="mt-6 text-xs leading-relaxed text-ink-soft">
              Your agreement is not saved. Each check is one AI request.
            </p>
            </div>
          </section>
        )}

        {view === "loading" && (
          <section className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center">
            <div className="relative h-24 w-[4.5rem] overflow-hidden rounded-sm border border-line bg-sheet">
              <div className="mt-4 space-y-2 px-3">
                <div className="h-1.5 w-full rounded bg-line" />
                <div className="h-1.5 w-4/5 rounded bg-line" />
                <div className="h-1.5 w-full rounded bg-line" />
                <div className="h-1.5 w-3/5 rounded bg-line" />
              </div>
              <div
                className="scan-line absolute inset-x-0 top-0 h-0.5 bg-teal"
                style={{ animation: "scan 1.6s ease-in-out infinite alternate" }}
              />
            </div>
            <p className="mt-6 font-display text-lg font-medium text-ink">
              Reading your agreement...
            </p>
            <p className="mt-1 max-w-xs text-sm leading-relaxed text-ink-soft">
              We check each clause against common practice in Bangalore.
            </p>
          </section>
        )}

        {view === "result" && result && band && (
          <div
            ref={resultTop}
            className="max-lg:flex max-lg:flex-col lg:grid lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:gap-10 lg:pt-4"
          >
            <div className="max-lg:contents lg:sticky lg:top-20 lg:self-start">
            <section className="max-lg:order-1 flex flex-col items-center px-5 pt-8 text-center lg:px-0 lg:pt-0">
              <ScoreSeal score={result.lease_score} />
              <p className="mt-3 font-display text-lg font-semibold text-ink">
                This agreement is {band.word} for you
              </p>
              <p className="mt-1 max-w-sm text-[15px] leading-relaxed text-ink-soft">{summary}</p>
              <button
                type="button"
                onClick={openScan}
                className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-teal bg-sheet px-4 text-sm font-semibold text-teal transition-colors duration-200 hover:bg-teal-soft"
              >
                <Camera className="h-4 w-4" /> Scan your flat
              </button>
            </section>

            <div className="max-lg:order-3 px-5 pt-6 lg:px-0">
              <button
                type="button"
                onClick={() => setView("moveOut")}
                className="mb-2 flex min-h-12 w-full items-center justify-center rounded-md border border-teal bg-teal-soft px-4 text-base font-semibold text-teal-deep"
              >
                Move-out check
              </button>
              <button
                type="button"
                onClick={reset}
                className="min-h-11 w-full rounded-md border border-line bg-sheet px-4 text-sm font-medium text-ink"
              >
                Check another agreement
              </button>
            </div>
            </div>

            <div className="max-lg:contents">
            <div className="max-lg:order-2 mt-7 px-5 lg:mt-0 lg:px-0">
              <div
                role="group"
                aria-label="Language for the explanation"
                className="flex rounded-md border border-line bg-sheet p-1"
              >
                {(["en", "kn", "hi"] as Language[]).map(code => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLanguage(code)}
                    aria-pressed={language === code}
                    className={`min-h-10 flex-1 rounded px-1 text-sm font-medium transition-colors duration-150 ${
                      language === code ? "bg-teal text-white" : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {LANGUAGE_LABEL[code]}
                  </button>
                ))}
              </div>
              {translate.isPending && (
                <p className="mt-2 flex items-center gap-2 text-xs text-ink-soft">
                  <Loader2 className="h-3 w-3 animate-spin" /> Translating...
                </p>
              )}
              {translateError && (
                <p role="alert" className="mt-2 text-xs text-risk-high">
                  {translateError}
                </p>
              )}

              <div className="mt-5 flex items-baseline justify-between gap-3">
                <h2 className="font-display text-base font-semibold text-ink">
                  {shownRisks.length === 0
                    ? "No risky clauses found. This agreement looks fair."
                    : `${shownRisks.length} risky ${shownRisks.length === 1 ? "clause" : "clauses"}`}
                </h2>
                {source === "sample" && (
                  <span className="text-xs text-ink-soft">Sample agreement</span>
                )}
              </div>

              {shownRisks.length > 0 && (
              <button
                type="button"
                onClick={copyAll}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-teal bg-teal-soft px-4 text-sm font-semibold text-teal-deep transition-colors duration-200 hover:bg-teal/15"
              >
                {copiedAll ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedAll ? "Copied. Paste it in WhatsApp." : "Copy all questions"}
              </button>
              )}
            </div>

            <div className="mt-5 space-y-3 px-5">
              {shownRisks.map((item, index) => (
                <RiskCard
                  key={`${index}-${item.clause.slice(0, 24)}`}
                  item={item}
                  rank={index + 1}
                  language={language}
                />
              ))}
            </div>
            </div>
          </div>
        )}

        {view === "furniture" && (
          <FurnitureScan
            list={furnitureList}
            onListChange={setFurnitureList}
            photos={photos}
            onAddFiles={addPhotos}
            onRemovePhoto={index => {
              setPhotos(current => current.filter((_, position) => position !== index));
              setSamplePhotos(false);
            }}
            onLoadSample={loadSamplePhotos}
            onCheck={checkFurniture}
            busy={scan.isPending || busyPhotos}
            error={furnitureError}
            sample={samplePhotos}
            onBack={() => setView("result")}
          />
        )}

        {view === "furnitureResult" && (
          <FurnitureResult
            rows={rows}
            photos={photos.map(photo => photo.preview)}
            onMakeCounter={makeCounter}
            onBack={() => setView("furniture")}
            busy={counterBusy}
            error={furnitureError}
          />
        )}

        {view === "moveOut" && (
          <MoveOut
            report={moveInReport}
            onBack={() => setView("result")}
            onStartSample={startSampleMoveIn}
          />
        )}
        {view === "ratings" && <Ratings onBack={() => setView("input")} />}
        {view === "counter" && (
          <CounterAgreement
            language={language}
            rows={rows}
            changes={changes}
            photos={photos.map(photo => photo.preview)}
            reportId={reportId}
            createdAt={reportAt}
            photoTimes={photos.map(photo => photo.takenAt ?? reportAt)}
            onBack={() => setView("furnitureResult")}
          />
        )}
      </main>

      <footer className="mx-auto w-full max-w-md px-5 pt-10 pb-8 text-center text-xs text-ink-soft">
        LeaseLens gives information, not legal advice.
      </footer>
    </div>
  );
}
