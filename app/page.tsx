'use client';
// app/page.tsx – Demo-Version ohne Auth/DB
// FIX: Importfehler umgangen, indem das Dashboard in dieser Datei definiert wird.
// Grund: In Build-Umgebungen (Netlify/Linux) schlagen fehlerhafte/case-sensitive Pfade fehl.
// Diese Seite rendert direkt das Dashboard und benötigt keine externen Importe.

import React, { useMemo, useState } from 'react';

// --- Types -------------------------------------------------------------------
interface Submetrics {
  skills: number;
  impact: number;
  relationships: number;
  mindset: number;
}
interface Lever {
  id: string;
  label: string;
  target: keyof Submetrics;
  expectedDelta: number; // erwartete Score-Punkte auf Submetrik
  estMin: number; // Aufwand in Minuten
  rationale: string; // Begründung/Warum sehe ich das?
}

// --- Utils -------------------------------------------------------------------
const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));

function getISOWeekYear(date: Date) {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7; // 1..7 (Mo=1)
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  return tmp.getUTCFullYear();
}
function getISOWeek(date: Date) {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7; // 1..7 (Mo=1)
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((+tmp - +yearStart) / 86400000 + 1) / 7);
}
function getWeekKey(d: Date = new Date()) {
  const y = getISOWeekYear(d);
  const w = getISOWeek(d);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

// --- Seed: Start-Score -------------------------------------------------------
const initialSubsSeed: Submetrics = {
  skills: 62,
  impact: 40,
  relationships: 35,
  mindset: 80,
};
const WEIGHTS: Record<keyof Submetrics, number> = {
  skills: 0.4,
  impact: 0.3,
  relationships: 0.2,
  mindset: 0.1,
};
const totalScore = (s: Submetrics) =>
  Math.round(
    WEIGHTS.skills * s.skills +
    WEIGHTS.impact * s.impact +
    WEIGHTS.relationships * s.relationships +
    WEIGHTS.mindset * s.mindset
  );

// --- Hebel-Bibliothek (15 Items) --------------------------------------------
const LEVERS: Lever[] = [
  { id: 'impact_case_quant', label: 'Case quantifizieren (STAR)', target: 'impact', expectedDelta: 5, estMin: 45, rationale: '1 quantifizierter Case erhöht Impact-Subscore spürbar; exportierbar fürs Portfolio.' },
  { id: 'rel_sponsor_ping', label: 'Sponsor anpingen (Update)', target: 'relationships', expectedDelta: 3, estMin: 10, rationale: 'Überfälliger Ping schließt Sichtbarkeits-Lücke und hebt Beziehungs-Score.' },
  { id: 'skills_kpi_deck', label: 'KPI-Deck definieren (3 Outcomes)', target: 'skills', expectedDelta: 2, estMin: 30, rationale: 'Klarheit über Outcome-KPIs steigert Entscheidungs- und Execution-Qualität.' },
  { id: 'mind_weekly_review', label: 'Weekly-Review abschließen', target: 'mindset', expectedDelta: 1, estMin: 10, rationale: 'Streak halten, Lernschleifen schließen, nächste Woche fokussieren.' },
  { id: 'impact_portfolio_export', label: 'Portfolio-Export (1 Case)', target: 'impact', expectedDelta: 3, estMin: 20, rationale: 'Sichtbarkeit/Verhandlung – Case als PDF/MD; schneller Impact-Boost.' },
  { id: 'rel_referral', label: 'Referral anfragen (1 Kontakt)', target: 'relationships', expectedDelta: 2, estMin: 15, rationale: 'Sozialer Beweis; öffnet Türen und steigert Netzwerk-Wert.' },
  { id: 'skills_microlearn', label: 'Micro-Learning 20 Min (Skill-Lücke)', target: 'skills', expectedDelta: 1, estMin: 20, rationale: 'Gezieltes Lernen zu einer erkannte JD-Lücke (konkret, kurz).' },
  { id: 'impact_star_write', label: 'STAR-Case schreiben (≤120 Wörter)', target: 'impact', expectedDelta: 3, estMin: 25, rationale: 'Komprimiert den Beitrag; Grundlage für Portfolio/Interview.' },
  { id: 'rel_linkedin_post', label: 'LinkedIn-Post: Resultat teilen', target: 'relationships', expectedDelta: 2, estMin: 20, rationale: 'Leichte Reichweite + Opportunity-Surface; stärkt Sichtbarkeit.' },
  { id: 'skills_jd_gap', label: 'JD-Gap-Analyse (Zielrolle)', target: 'skills', expectedDelta: 2, estMin: 30, rationale: 'Explizite Lücken definieren → fokussierte Hebel & Lernpfad.' },
  { id: 'rel_coffee_chat', label: 'Coffee-Chat buchen (30 Min)', target: 'relationships', expectedDelta: 2, estMin: 10, rationale: 'Niedrigschwelliges Networking; spätere Sponsor/Referral-Option.' },
  { id: 'skills_ab_hypotheses', label: 'A/B-Hypothesenliste (5)', target: 'skills', expectedDelta: 2, estMin: 25, rationale: 'Strukturiert Experimentdenken; schnelle Umsetzung im Mini-Projekt.' },
  { id: 'rel_mentor_prep', label: 'Mentor-Check-in vorbereiten', target: 'relationships', expectedDelta: 1, estMin: 15, rationale: 'Klare Agenda + Zahlen → qualitatives Feedback, Sponsoring-Chancen.' },
  { id: 'mind_focus_sprint', label: 'Fokus-Sprint planen (Top-3)', target: 'mindset', expectedDelta: 1, estMin: 15, rationale: 'Ablenkungen reduzieren; Hebel in Kalender festziehen.' },
  { id: 'impact_milestone_review', label: 'Mini-Projekt Meilenstein-Review', target: 'impact', expectedDelta: 2, estMin: 20, rationale: 'Zahlen verdichten, nächste Iteration fixieren, Impact sichtbar machen.' },
];

// --- Auswahl: Nur aus den zwei schwächsten Submetriken ----------------------
function pickTopLevers(subs: Submetrics, catalog: Lever[], n = 3): Lever[] {
  const sortedKeys = (['skills', 'impact', 'relationships', 'mindset'] as (keyof Submetrics)[]).sort(
    (a, b) => subs[a] - subs[b]
  );
  const focusTargets = new Set(sortedKeys.slice(0, 2)); // 2 schwächste Submetriken
  const inFocus = catalog.filter((l) => focusTargets.has(l.target));
  const byEfficiency = (a: Lever, b: Lever) => b.expectedDelta / Math.max(5, b.estMin) - a.expectedDelta / Math.max(5, a.estMin);
  const top = inFocus.sort(byEfficiency).slice(0, n);
  return top; // strikt nur Fokus-Targets
}

// --- Score-Update beim Toggle ------------------------------------------------
function updateSubsToggle(subs: Submetrics, lever: Lever, isCurrentlyCompleted: boolean): Submetrics {
  const delta = isCurrentlyCompleted ? -lever.expectedDelta : lever.expectedDelta;
  const nextVal = clamp((subs[lever.target] as number) + delta, 0, 100);
  return { ...subs, [lever.target]: nextVal } as Submetrics;
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className="mb-3">
      <div className="flex justify-between text-sm text-gray-700">
        <span>{label}</span>
        <span className="font-medium">{value}</span>
      </div>
      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
        <div className="h-2 bg-black/80" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl shadow-sm border border-gray-200 p-4 md:p-6 bg-white">
      <h2 className="text-lg md:text-xl font-semibold mb-4">{title}</h2>
      {children}
    </div>
  );
}

function MiniProjectWizard({ onCreateSTAR }: { onCreateSTAR: (star: string) => void }) {
  const [projectId, setProjectId] = useState<string>('101');
  const [title, setTitle] = useState('Onboarding-Flow verbessern: Aktivierungsrate +8 pp');
  const [kpi, setKpi] = useState('Activation 7-Tage');
  const [baseline, setBaseline] = useState('41 %');
  const [target, setTarget] = useState('≥ 49 %');
  const [guardrails, setGuardrails] = useState('Retention D14 stabil, Support-Tickets unverändert');
  const [actions, setActions] = useState(
    'Feldreduktion Schritt 2, Micro-Copy, Auto-Advance, A/B-Tests; Aha-Checklist + Nudge-Mail'
  );

  const buildSTAR = () => {
    const H = `Projekt-ID: ${projectId} | Titel: ${title}`;
    const S = `S: ${kpi} stagnierte bei ${baseline}; größter Drop-off im kritischen Schritt.`;
    const T = `T: ${kpi} in 4 Wochen auf ${target} steigern; Guardrails: ${guardrails}.`;
    const A = `A: ${actions}. Tägliches Monitoring und Segment-Reviews.`;
    const R = `R: ${kpi} erreicht ${target}; Drop-off deutlich reduziert; Guardrails ok.`;
    const star = [H, S, T, A, R].join('\n');
    onCreateSTAR(star);
  };

  return (
    <div className="space-y-3">
      <div className="grid md:grid-cols-2 gap-3">
        <input className="border rounded-xl px-3 py-2" value={projectId} onChange={(e) => setProjectId(e.target.value)} placeholder="Projekt-ID" />
        <input className="border rounded-xl px-3 py-2" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titel" />
        <input className="border rounded-xl px-3 py-2" value={kpi} onChange={(e) => setKpi(e.target.value)} placeholder="KPI" />
        <input className="border rounded-xl px-3 py-2" value={baseline} onChange={(e) => setBaseline(e.target.value)} placeholder="Baseline" />
        <input className="border rounded-xl px-3 py-2" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Ziel" />
      </div>
      <input className="border rounded-xl px-3 py-2 w-full" value={guardrails} onChange={(e) => setGuardrails(e.target.value)} placeholder="Guardrails" />
      <textarea className="border rounded-xl px-3 py-2 w-full min-h-[90px]" value={actions} onChange={(e) => setActions(e.target.value)} placeholder="Aktionen" />
      <div className="flex gap-2">
        <button onClick={buildSTAR} className="px-4 py-2 rounded-xl bg-black text-white">STAR-Draft erzeugen</button>
      </div>
    </div>
  );
}

// --- Hauptkomponente ---------------------------------------------------------
function CareerCoachDashboard({
  initialSubs,
  toggleLeverServer,
}: {
  initialSubs?: Submetrics;
  toggleLeverServer?: (leverId: string, isCompleting: boolean, weekKey: string) => Promise<{ newSubs?: Submetrics; appliedWeek?: string | null } | void>;
} = {}) {
  const [subs, setSubs] = useState<Submetrics>(initialSubs ?? initialSubsSeed);
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [starText, setStarText] = useState<string>('');
  const [weeklyApplied, setWeeklyApplied] = useState<Record<string, string>>({}); // leverId -> weekKey der letzten Anrechnung

  // Schwächste Submetriken berechnen (für UI-Hinweis)
  const sortedKeys = useMemo(
    () => (['skills', 'impact', 'relationships', 'mindset'] as (keyof Submetrics)[]).sort((a, b) => subs[a] - subs[b]),
    [subs]
  );
  const focusHint = `${sortedKeys[0]} + ${sortedKeys[1]}`;

  const suggested = useMemo(() => pickTopLevers(subs, LEVERS, 3), [subs]);
  const score = totalScore(subs);

  const toggleLever = async (lever: Lever) => {
    const isDone = !!completed[lever.id];
    const weekKey = getWeekKey();
    let nextSubs = subs;
    const countedWeek = weeklyApplied[lever.id];

    // Falls Server-Action vorhanden: dort durchsetzen (RLS/DB-Regeln)
    if (toggleLeverServer) {
      try {
        const res = await toggleLeverServer(lever.id, !isDone, weekKey);
        if (res?.newSubs) nextSubs = res.newSubs;
        if (!isDone && res?.appliedWeek) setWeeklyApplied({ ...weeklyApplied, [lever.id]: res.appliedWeek });
      } catch (e) {
        console.warn('toggleLeverServer error', e);
      }
    } else {
      // Lokale Fallback-Logik (Option A):
      if (!isDone) {
        if (countedWeek !== weekKey) {
          nextSubs = updateSubsToggle(subs, lever, false);
          setWeeklyApplied({ ...weeklyApplied, [lever.id]: weekKey });
        }
      } else {
        if (countedWeek === weekKey) {
          nextSubs = updateSubsToggle(subs, lever, true);
          // appliedWeek NICHT löschen → kein erneutes Zählen in derselben Woche
        }
      }
    }

    setSubs(nextSubs);
    setCompleted({ ...completed, [lever.id]: !isDone });
  };

  const weekKeyNow = getWeekKey();

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8 space-y-6 font-sans">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl md:text-3xl font-bold">Karriere-Coach · Dashboard (MVP)</h1>
        <div className="text-sm text-gray-500">App Router · Tailwind · local state</div>
      </header>

      {/* Score */}
      <Section title={`Start-Score: ${score}`}>
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <Bar label="Skills (40 %)" value={subs.skills} />
            <Bar label="Impact (30 %)" value={subs.impact} />
            <Bar label="Beziehungen (20 %)" value={subs.relationships} />
            <Bar label="Mindset (10 %)" value={subs.mindset} />
          </div>
          <div className="rounded-xl bg-gray-50 border p-4 text-sm leading-relaxed">
            <p className="font-medium mb-1">Gewichtung</p>
            <p>Skills 40 %, Impact 30 %, Beziehungen 20 %, Mindset 10 % → Total = gewichteter Mittelwert.</p>
            <p className="mt-2">Vorschläge fokussieren <span className="font-medium">{focusHint}</span> (zwei schwächste Submetriken).</p>
          </div>
        </div>
      </Section>

      {/* Hebel */}
      <Section title="Hebel dieser Woche (automatisch vorgeschlagen)">
        <div className="grid md:grid-cols-3 gap-4">
          {suggested.map((l) => (
            <div key={l.id} className="border rounded-2xl p-4 bg-white shadow-sm">
              <div className="text-sm text-gray-500 mb-1">Ziel: {l.target}</div>
              <h3 className="font-semibold mb-1">{l.label}</h3>
              <p className="text-sm text-gray-700 mb-3">{l.rationale}</p>
              <div className="flex items-center gap-3 text-sm">
                <span className="px-2 py-1 rounded-full bg-gray-100">+{l.expectedDelta} Pkt</span>
                <span className="px-2 py-1 rounded-full bg-gray-100">{l.estMin} Min</span>
              </div>
              {weeklyApplied[l.id] === weekKeyNow && (
                <div className="mt-2 text-xs text-gray-600">Diese Woche bereits gezählt (Weekly-Cap aktiv)</div>
              )}
              <button
                onClick={() => toggleLever(l)}
                className={`mt-3 w-full px-3 py-2 rounded-xl border ${ 
                  completed[l.id]
                    ? 'bg-white text-black border-black'
                    : 'bg-black text-white border-black'
                }`}
              >
                {completed[l.id] ? 'Rückgängig (Score −)' : 'Abhaken & Score erhöhen'}
              </button>
            </div>
          ))}
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-gray-600">Komplette Hebel-Bibliothek (15)</summary>
          <div className="mt-3 grid md:grid-cols-2 gap-3">
            {LEVERS.map((l) => (
              <div key={l.id} className="text-sm p-3 border rounded-xl">
                <div className="font-medium">{l.label}</div>
                <div className="text-gray-600">Ziel: {l.target} · Δ {l.expectedDelta} · {l.estMin} Min</div>
                <div className="text-gray-700">{l.rationale}</div>
              </div>
            ))}
          </div>
        </details>
      </Section>

      {/* Mini-Projekt Wizard */}
      <Section title="Impact-Mini-Projekt (Wizard)">
        <MiniProjectWizard onCreateSTAR={setStarText} />
        {starText && (
          <div className="mt-4 border rounded-xl p-4 bg-gray-50">
            <div className="text-sm text-gray-500 mb-2">STAR-Draft</div>
            <pre className="whitespace-pre-wrap text-sm">{starText}</pre>
            <div className="mt-3 flex gap-2">
              <button className="px-3 py-2 rounded-xl bg-black text-white" onClick={() => navigator.clipboard.writeText(starText)}>In Zwischenablage kopieren</button>
              <button className="px-3 py-2 rounded-xl border" onClick={() => setStarText('')}>Zurücksetzen</button>
            </div>
          </div>
        )}
      </Section>

      {/* Hinweise */}
      <Section title="Nächste technische Schritte">
        <ol className="list-decimal pl-6 space-y-1 text-sm">
          <li>Komponenten in Next.js (App Router) als Server/Client Components strukturieren.</li>
          <li>Supabase: Auth + Tabellen (user, score, lever, user_lever, project, review_weekly).</li>
          <li>CRON/QStash: täglicher Nudge „Hebel des Tages“ per Resend versenden.</li>
          <li>Export: STAR-Case als Markdown generieren; bei Bedarf PDF via serverseitigem Render.</li>
        </ol>
      </Section>
    </div>
  );
}

// --- Page Export -------------------------------------------------------------
export default function Page() {
  // Erwartetes Verhalten (Demo): Startseite rendert direkt das Dashboard (ohne Login/DB)
  return <CareerCoachDashboard />;
}

// --- Dev-Smoke-Tests (laufen im Browser-Dev-Build) ---------------------------
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  (function runSmokeTests() {
    try {
      const s0: Submetrics = { skills: 0, impact: 0, relationships: 0, mindset: 0 };
      console.assert(totalScore(s0) === 0, 'totalScore(0) sollte 0 sein');

      const sSkills: Submetrics = { skills: 100, impact: 0, relationships: 0, mindset: 0 };
      console.assert(totalScore(sSkills) === Math.round(0.4 * 100), 'Skills-Gewichtung 40 %');

      const sImpact: Submetrics = { skills: 0, impact: 100, relationships: 0, mindset: 0 };
      console.assert(totalScore(sImpact) === Math.round(0.3 * 100), 'Impact-Gewichtung 30 %');

      // Nur zwei schwächste Targets zulassen
      const picks = pickTopLevers({ skills: 80, impact: 50, relationships: 35, mindset: 90 }, LEVERS, 3);
      const allowed = new Set(['impact', 'relationships']);
      console.assert(picks.length === 3 && picks.every((p) => allowed.has(p.target)), 'Nur zwei schwächste Submetriken erlaubt');

      // Weekly-Cap Logik (deterministisch mit fixem Datum)
      const weekKey = getWeekKey(new Date('2025-08-26T12:00:00Z'));
      const x: Lever = { id: 'x', label: 'X', target: 'skills', expectedDelta: 10, estMin: 5, rationale: '' };
      let subsLocal: Submetrics = { skills: 0, impact: 0, relationships: 0, mindset: 0 };
      let applied: Record<string, string> = {};
      // 1) Erstes Abhaken → +10
      if (applied[x.id] !== weekKey) { subsLocal = updateSubsToggle(subsLocal, x, false); applied[x.id] = weekKey; }
      console.assert(subsLocal.skills === 10, 'erste Anrechnung');
      // 2) Entabgehaken → −10 (diese Woche zurück auf 0), Weekly-Cap bleibt gesetzt
      if (applied[x.id] === weekKey) { subsLocal = updateSubsToggle(subsLocal, x, true); }
      console.assert(subsLocal.skills === 0, 'Entabgehaken setzt auf 0 (diese Woche)');
      // 3) Erneut abhaken in derselben Woche → darf NICHT erneut zählen
      if (applied[x.id] !== weekKey) { subsLocal = updateSubsToggle(subsLocal, x, false); applied[x.id] = weekKey; }
      console.assert(subsLocal.skills === 0, 'Weekly-Cap verhindert erneute Anrechnung in derselben Woche');

      // 4) Entabgehaken in ANDERER Woche ändert den aktuellen Wert nicht (Option A)
      const prevWeek = '2025-W34'; // Beispiel
      applied[x.id] = prevWeek; // wurde in früherer Woche gezählt
      const before = { ...subsLocal };
      // Uncheck in neuer Woche → kein Effekt auf 'before'
      if (applied[x.id] === weekKey) { subsLocal = updateSubsToggle(subsLocal, x, true); }
      console.assert(JSON.stringify(subsLocal) === JSON.stringify(before), 'Entabgehaken aus Vorwoche hat keinen Effekt (Option A)');
    } catch (e) {
      console.warn('Smoke-Tests warnen:', e);
    }
  })();
}
