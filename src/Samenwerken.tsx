import { useEffect, useState } from "react";
import { Paragraph, PrimaryActionButton, SecondaryActionButton, StatusBadge, SubtleButton } from "@utrecht/component-library-react";

/**
 * Samen bewerken (RTC 0.1) in het paneel: de deelnemersbalk (altijd
 * zichtbaar, met banners) en de module Samenwerken. Het paneel kent alleen
 * deze toestand en deze acties; de verbinding, Yjs en de binding met de editor
 * zitten in de werkomgeving (oa-adapters, src/samenwerken). Zie
 * claude/OA-ontwerp-samen-bewerken.md, "Weergave in het paneel".
 */
export type SwModus = "open" | "exclusief";
export type SwBesluit = "toelaten" | "lezen" | "weigeren" | "iedereen";

export interface SwDeelnemer {
  client: number;
  sub: string;
  naam: string;
  initialen: string;
  kleur: string;
  editor: string;
  blok: string | null;
  zelf: boolean;
  gedimd: boolean;
}

export interface SwBanner {
  id: number;
  soort: "uitnodiging" | "versie" | "geweigerd" | "verbinding" | "toegang" | "info";
  tekst: string;
}

export interface SamenwerkStand {
  fase: "uit" | "klaar" | "verbinden" | "verbonden" | "opnieuw" | "fout";
  rol: "schrijven" | "lezen" | null;
  modus: SwModus;
  gastheer: string | null;
  ikBenGastheer: boolean;
  uitnodiging: { sub: string; naam: string }[];
  deelnemers: SwDeelnemer[];
  grendels: { blok: string; door: string; tekst: string }[];
  vragen: { vraagId: string; naam: string }[];
  wachtOpToegang: boolean;
  laatsteVersie: { versie: number; door: string } | null;
  banners: SwBanner[];
  melding: string | null;
}

export interface SwKaartje {
  kaartje: string;
  adres: string;
  recht?: "schrijven" | "lezen";
}

/** Wat de werkomgeving geeft (in oa-adapters: de klasse Samenwerken). */
export interface SamenwerkenBron {
  koppel(o: { object: string; kaartje: (modus?: SwModus) => Promise<SwKaartje> }): void;
  ontkoppel(): void;
  abonneer(f: (s: SamenwerkStand) => void): () => void;
  doeMee(modus?: SwModus): Promise<void>;
  weiger(): void;
  verlaat(): Promise<void>;
  zetModus(m: SwModus): void;
  beantwoord(vraagId: string, besluit: SwBesluit): void;
  vraagToegang(): void;
  draagOver(sub: string): void;
  gaNaar(blok: string): Promise<void>;
  sluitBanner(id: number): void;
}

const EDITOR: Record<string, string> = {
  libreoffice: "LibreOffice",
  collabora: "Collabora",
  "word-desktop": "Word",
  "word-web": "Word op het web",
  demo: "Demo",
};
export const editorNaam = (e: string) => EDITOR[e] ?? e;

export function useSamenwerkStand(bron?: SamenwerkenBron): SamenwerkStand | null {
  const [stand, zet] = useState<SamenwerkStand | null>(null);
  useEffect(() => (bron ? bron.abonneer(zet) : undefined), [bron]);
  return stand;
}

function Rondje({ d, klein }: { d: SwDeelnemer; klein?: boolean }) {
  return (
    <span
      className={`oa-sw-rondje${d.gedimd ? " oa-sw-gedimd" : ""}${klein ? " oa-sw-klein" : ""}`}
      style={{ background: d.kleur }}
      title={`${d.naam}${d.zelf ? " (jij)" : ""} · ${editorNaam(d.editor)}${d.gedimd ? " · even niet actief" : ""}`}
      aria-hidden="true"
    >
      {d.initialen}
    </span>
  );
}

/**
 * De deelnemersbalk: bovenin het paneel, in elke module. Leeg (en zonder
 * ruimte) als er niemand anders is en er niets te melden valt.
 */
export function Deelnemersbalk({ bron, stand, open }: { bron: SamenwerkenBron; stand: SamenwerkStand | null; open: () => void }) {
  if (!stand) return null;
  const inKamer = stand.fase === "verbonden" || stand.fase === "opnieuw" || stand.fase === "verbinden";
  const anderen = stand.deelnemers.filter((d) => !d.zelf);
  const iets = inKamer || stand.uitnodiging.length > 0 || stand.banners.length > 0 || stand.vragen.length > 0;
  if (!iets) return null;
  const getoond = stand.deelnemers.slice(0, 4);
  const meer = stand.deelnemers.length - getoond.length;
  const status = stand.fase === "verbonden" ? "verbonden" : stand.fase === "opnieuw" ? "opnieuw verbinden" : stand.fase === "verbinden" ? "verbinden" : "";
  return (
    <div className="oa-sw">
      {inKamer && (
        <button type="button" className="oa-sw-balk" onClick={open} aria-label={`Samenwerken: ${anderen.length ? `met ${anderen.map((d) => d.naam).join(", ")}` : "nog niemand anders"}${status ? `, ${status}` : ""}. Open de module Samenwerken.`}>
          <span className="oa-sw-rondjes">
            {getoond.map((d) => (
              <Rondje key={d.client} d={d} />
            ))}
            {meer > 0 && <span className="oa-sw-meer">+{meer}</span>}
          </span>
          {stand.rol === "lezen" && <span className="oa-sw-label">alleen lezen</span>}
          {stand.modus === "exclusief" && <span className="oa-sw-label">exclusief</span>}
          <span className={`oa-sw-status oa-sw-${stand.fase}`} title={status} aria-hidden="true" />
        </button>
      )}
      <div aria-live="polite" className="oa-sw-banners">
        {stand.uitnodiging.length > 0 && (
          <div className="oa-sw-banner oa-sw-uitnodiging">
            <span>{namen(stand.uitnodiging.map((x) => x.naam))} {stand.uitnodiging.length > 1 ? "hebben" : "heeft"} dit document ook open. Samen bewerken?</span>
            <span className="oa-sw-knoppen">
              <SecondaryActionButton onClick={() => void bron.doeMee()}>Ja</SecondaryActionButton>
              <SubtleButton onClick={() => bron.weiger()}>Nee, alleen lezen</SubtleButton>
            </span>
          </div>
        )}
        {stand.vragen.map((v) => (
          <div key={v.vraagId} className="oa-sw-banner oa-sw-vraag">
            <span>{v.naam} vraagt toegang om mee te schrijven.</span>
            <span className="oa-sw-knoppen">
              <SecondaryActionButton onClick={() => bron.beantwoord(v.vraagId, "toelaten")}>Toelaten</SecondaryActionButton>
              <SubtleButton onClick={() => bron.beantwoord(v.vraagId, "lezen")}>Alleen lezen</SubtleButton>
              <SubtleButton onClick={() => bron.beantwoord(v.vraagId, "weigeren")}>Weigeren</SubtleButton>
              <SubtleButton onClick={() => bron.beantwoord(v.vraagId, "iedereen")}>Iedereen toelaten</SubtleButton>
            </span>
          </div>
        ))}
        {stand.banners.map((b) => (
          <div key={b.id} className={`oa-sw-banner oa-sw-${b.soort}`}>
            <span>{b.tekst}</span>
            <button type="button" className="oa-sw-sluit" aria-label="Melding sluiten" onClick={() => bron.sluitBanner(b.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** De module Samenwerken: deelnemers, modus, grendels en acties. */
export function SamenwerkenModule({ bron, stand, object }: { bron: SamenwerkenBron; stand: SamenwerkStand | null; object: string | null }) {
  const [bezig, zetBezig] = useState(false);
  if (!object) {
    return (
      <section className="oa-sectie" aria-label="Samenwerken">
        <Paragraph>Samen bewerken kan als dit stuk in het register staat. Leg eerst een versie vast (Overzicht).</Paragraph>
      </section>
    );
  }
  if (!stand || stand.fase === "uit") return null;
  if (stand.fase === "klaar" || stand.fase === "fout") {
    const start = async (m: SwModus) => {
      zetBezig(true);
      try {
        await bron.doeMee(m);
      } finally {
        zetBezig(false);
      }
    };
    return (
      <section className="oa-sectie" aria-label="Samenwerken">
        {stand.melding && <Paragraph className="oa-sw-fout">{stand.melding}</Paragraph>}
        <Paragraph>
          Schrijf tegelijk met collega's aan dit document, ook als zij in een andere editor werken. Ieder ziet de wijzigingen van de anderen binnen een paar seconden; een alinea waarin iemand typt, is zolang voor de anderen alleen-lezen.
        </Paragraph>
        <div className="oa-knoppenrij">
          <PrimaryActionButton disabled={bezig} onClick={() => void start("open")}>
            Samen bewerken
          </PrimaryActionButton>
          <SecondaryActionButton disabled={bezig} onClick={() => void start("exclusief")}>
            Exclusief openen
          </SecondaryActionButton>
        </div>
        <Paragraph small>Exclusief: anderen lezen mee en vragen jou om mee te mogen schrijven.</Paragraph>
      </section>
    );
  }
  const schrijvers = stand.deelnemers.filter((d) => !d.zelf && !d.gedimd);
  const gastheer = stand.deelnemers.find((d) => d.sub === stand.gastheer);
  return (
    <>
      <section className="oa-sectie" aria-label="Deelnemers">
        <ul className="oa-sw-lijst">
          {stand.deelnemers.map((d) => (
            <li key={d.client}>
              <Rondje d={d} klein />
              <span className="oa-sw-naam">
                {d.naam}
                {d.zelf && " (jij)"}
                {d.sub === stand.gastheer && <span className="oa-klein"> · gastheer</span>}
                <br />
                <span className="oa-klein">
                  {editorNaam(d.editor)}
                  {d.gedimd && " · even niet actief"}
                </span>
              </span>
              {!d.zelf && d.blok && (
                <SubtleButton onClick={() => void bron.gaNaar(d.blok!)} aria-label={`Ga naar waar ${d.naam} werkt`}>
                  Ga naar
                </SubtleButton>
              )}
            </li>
          ))}
        </ul>
        {stand.fase === "opnieuw" && <Paragraph small>Verbinding weg; wordt hersteld. Je kunt doorwerken.</Paragraph>}
      </section>

      <section className="oa-sectie" aria-label="Werkwijze">
        <Paragraph>
          {stand.modus === "exclusief" ? (
            <>
              <StatusBadge status="warning">Exclusief</StatusBadge> {stand.ikBenGastheer ? "Jij" : (gastheer?.naam ?? "De gastheer")} bepaalt wie meeschrijft.
            </>
          ) : (
            <>
              <StatusBadge status="success">Open</StatusBadge> Iedereen die het document mag wijzigen, schrijft mee.
            </>
          )}
        </Paragraph>
        {stand.ikBenGastheer && (
          <div className="oa-knoppenrij">
            {stand.modus === "open" ? (
              <SecondaryActionButton onClick={() => bron.zetModus("exclusief")}>Exclusief maken</SecondaryActionButton>
            ) : (
              <SecondaryActionButton onClick={() => bron.zetModus("open")}>Iedereen toelaten</SecondaryActionButton>
            )}
            {schrijvers.length > 0 && (
              <label className="oa-sw-over">
                <span className="oa-klein">Gastheer overdragen aan </span>
                <select defaultValue="" onChange={(e) => e.target.value && bron.draagOver(e.target.value)}>
                  <option value="">kies…</option>
                  {schrijvers.map((d) => (
                    <option key={d.client} value={d.sub}>
                      {d.naam}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        {stand.rol === "lezen" && stand.modus === "exclusief" && (
          <div className="oa-knoppenrij">
            <PrimaryActionButton disabled={stand.wachtOpToegang} onClick={() => bron.vraagToegang()}>
              {stand.wachtOpToegang ? "Wacht op antwoord…" : "Toegang vragen"}
            </PrimaryActionButton>
          </div>
        )}
        {stand.rol === "lezen" && stand.modus === "open" && <Paragraph small>Je kijkt mee; wijzigen mag je dit stuk niet.</Paragraph>}
      </section>

      {stand.grendels.length > 0 && (
        <section className="oa-sectie" aria-label="Vergrendelde alinea's">
          <Paragraph small>Hier typt nu iemand anders; voor jou zolang alleen-lezen:</Paragraph>
          <ul className="oa-sw-grendels">
            {stand.grendels.map((g) => (
              <li key={g.blok}>
                <span>“{g.tekst || "lege alinea"}”</span> <span className="oa-klein">· {g.door}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="oa-sectie" aria-label="Acties">
        {stand.laatsteVersie && (
          <Paragraph small>
            Laatst vastgelegd: versie {stand.laatsteVersie.versie}
            {stand.laatsteVersie.door && `, door ${stand.laatsteVersie.door}`}.
          </Paragraph>
        )}
        <Paragraph small>Opslaan gaat in deze eerste versie zoals altijd: één van jullie legt een versie vast (Overzicht); de anderen hebben dezelfde tekst.</Paragraph>
        <div className="oa-knoppenrij">
          <SecondaryActionButton onClick={() => void bron.verlaat()}>Sessie verlaten</SecondaryActionButton>
        </div>
      </section>
    </>
  );
}

function namen(n: string[]): string {
  if (n.length <= 1) return n[0] ?? "";
  return `${n.slice(0, -1).join(", ")} en ${n[n.length - 1]}`;
}
