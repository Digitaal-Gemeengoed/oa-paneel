import { useCallback, useEffect, useMemo, useState } from "react";
import { Heading3, Paragraph, PrimaryActionButton, SecondaryActionButton, StatusBadge, SubtleButton } from "@utrecht/component-library-react";
import {
  BESCHERMINGNAAM,
  WOO_VERWIJZINGNAAM,
  ZOEKSORTERINGEN,
  ZOEKSORTERINGNAAM,
  parseerZoekvraag,
  zoektermenUit,
  type Bescherming,
  type CentraalAntwoord,
  type Facet,
  type Procedure,
  type SchijfTreffer,
  type Taak,
  type WieBenIk,
  type WooDossierStuk,
  type WooVerwijzing,
  type Zoekantwoord,
  type Zoekdoel,
  type Zoekresultaat,
  type Zoekslag,
  type Zoeksortering,
} from "@digitaalgemeengoed/oa-contract";
import type { Verbinding } from "@digitaalgemeengoed/oa-kern";

type Melding = { soort: "ok" | "info" | "error" | "warning"; tekst: string } | null;

/** Wat de werkomgeving biedt om op de eigen schijven (of in Nextcloud) te zoeken; zonder: alleen het register. */
export interface Schijven {
  naam: string;
  zoek(woorden: string[], niet: string[], maximaal: number): Promise<{ bestanden: SchijfTreffer[]; compleet: boolean }>;
  tonen?(id: string): Promise<void>;
  openen?(id: string): Promise<void>;
}

type Filters = { formaat?: string; classificatie?: string; bescherming?: Bescherming; vertrouwelijkheid?: string; informatiecategorie?: string; door?: string };
const FILTERVELDEN: (keyof Filters)[] = ["formaat", "door", "classificatie", "bescherming", "vertrouwelijkheid", "informatiecategorie"];

const datum = (w?: string | number | null) => {
  if (!w) return "";
  const d = typeof w === "number" ? new Date(w * 1000) : new Date(w);
  return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" });
};
const dagenTot = (d: string) => Math.ceil((new Date(`${d}T23:59:59`).getTime() - Date.now()) / 864e5);
const esc = (w: string) => w.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Een fragment uit de index: alleen <mark> mag blijven (de rest is al ontsmet, maar zeker is zeker). */
const fragment = (h: string) => esc(h.replace(/<(?!\/?mark>)[^>]*>/gi, "")).replace(/&lt;(\/?)mark&gt;/gi, "<$1mark>");

/**
 * De module Zoeken (OA-ontwerp woo, fase 3), zoals de zoekpagina in de
 * XENA-demo: zoeken om te bewerken of voor een Woo-verzoek; in het register
 * (en de zoekindex), op de eigen schijven en in een centrale zoekindex; met
 * de zoektaal, filters, sorteren en voorstellen. Voor een Woo-verzoek:
 * stukken opnemen (een verwijzing naar een vaste versie; het stuk blijft waar
 * het is), opname vragen aan de eigenaar, en de zoekslag vastleggen.
 */
export function Zoeken({
  verbinding,
  wie,
  schijven,
  melding,
  fout,
  uit,
}: {
  verbinding: Verbinding;
  wie: WieBenIk | null;
  schijven?: Schijven;
  melding: (m: Melding) => void;
  fout: (e: unknown) => void;
  uit: boolean;
}) {
  const [doel, setDoel] = useState<Zoekdoel>("bewerken");
  const [procedures, setProcedures] = useState<Procedure[] | null>(null);
  const [gekozen, setGekozen] = useState<string>("");
  const [tab, setTab] = useState<"resultaten" | "inventaris">("resultaten");
  const [tekst, setTekst] = useState("");
  const [filters, setFilters] = useState<Filters>({});
  const [sorteren, setSorteren] = useState<Zoeksortering>("relevantie");
  const [bronnen, setBronnen] = useState({ register: true, schijven: !!schijven, centraal: true });
  const [register, setRegister] = useState<Zoekantwoord | null>(null);
  const [schijf, setSchijf] = useState<{ bestanden: SchijfTreffer[]; compleet: boolean } | null>(null);
  const [centraal, setCentraal] = useState<CentraalAntwoord | null>(null);
  const [heeftCentraal, setHeeftCentraal] = useState<boolean | null>(null);
  const [bezig, setBezig] = useState(false);
  const [gezocht, setGezocht] = useState<{ tekst: string; filters: Filters; bronnen: string[] } | null>(null);
  const [toegevoegd, setToegevoegd] = useState(0);
  const [dossier, setDossier] = useState<{ stukken: WooDossierStuk[]; verwijzingen: WooVerwijzing[] } | null>(null);
  const [zoekslagen, setZoekslagen] = useState<Zoekslag[]>([]);
  const [verzoeken, setVerzoeken] = useState<Taak[]>([]);

  const procedure = procedures?.find((p) => p.id === gekozen) ?? null;
  const woo = doel === "woo";

  // Woo: de lopende verzoeken, en wat er van jou als eigenaar wordt gevraagd.
  useEffect(() => {
    if (!woo || procedures) return;
    verbinding.procedures("open").then((l) => {
      const woo = l.filter((p) => p.soort === "woo-verzoek");
      setProcedures(woo);
      if (woo.length === 1) setGekozen(woo[0]!.id);
    }, fout);
  }, [woo, procedures, verbinding, fout]);

  const laadDossier = useCallback(async () => {
    try {
      // Wat de medewerker als eigenaar wordt gevraagd, ook zonder gekozen verzoek.
      const t = await verbinding.taken();
      setVerzoeken(t.filter((x) => x.soort === "toestemming" && x.aan.id === wie?.sub && (x.status === "open" || x.status === "bezig")));
      if (!gekozen) return setDossier(null);
      const [d, z] = await Promise.all([verbinding.wooDossier(gekozen), verbinding.zoekslagen(gekozen)]);
      setDossier(d);
      setZoekslagen(z);
    } catch (e) {
      fout(e);
    }
  }, [gekozen, verbinding, fout, wie]);
  useEffect(() => {
    if (woo) void laadDossier();
  }, [woo, laadDossier]);

  const voorstellen = useMemo(() => (woo && procedure ? zoektermenUit(`${procedure.onderwerp ?? ""} ${procedure.dossierTitel ?? ""}`) : []), [woo, procedure]);
  const alGezocht = (t: string) => zoekslagen.some((z) => z.vraag.toLowerCase().includes(t.toLowerCase()));

  const zoek = async (q = tekst, f = filters) => {
    const delen = parseerZoekvraag(q);
    if (!delen.woorden.length && !delen.velden.length) return;
    setBezig(true);
    setTab("resultaten");
    const vraagTekst = `${q}${f.door ? ` door:"${f.door}"` : ""}`.trim();
    const gebruikt: string[] = [];
    try {
      const [r, s, c] = await Promise.all([
        bronnen.register
          ? (gebruikt.push("register"),
            verbinding.zoeken({
              tekst: vraagTekst,
              doel,
              ...(woo && gekozen ? { procedure: gekozen } : {}),
              ...(f.formaat ? { formaat: f.formaat } : {}),
              ...(f.classificatie ? { classificatie: f.classificatie } : {}),
              ...(f.bescherming ? { bescherming: f.bescherming } : {}),
              ...(f.vertrouwelijkheid ? { vertrouwelijkheid: f.vertrouwelijkheid } : {}),
              ...(f.informatiecategorie ? { informatiecategorie: f.informatiecategorie } : {}),
              sorteren,
              aantal: 50,
            }))
          : Promise.resolve(null),
        schijven && bronnen.schijven && delen.woorden.length
          ? (gebruikt.push(schijven.naam), schijven.zoek(delen.woorden, delen.uitsluiten, 50).catch((e) => (melding({ soort: "warning", tekst: `Zoeken op de schijven: ${(e as Error).message}` }), null)))
          : Promise.resolve(null),
        bronnen.centraal && heeftCentraal !== false && delen.woorden.length
          ? verbinding.zoekenCentraal(delen.woorden.join(" "), 20).catch(() => null)
          : Promise.resolve(null),
      ]);
      setRegister(r);
      setSchijf(s);
      if (c) {
        setHeeftCentraal(c.bronnen.length > 0);
        if (c.bronnen.length) gebruikt.push(...c.bronnen.map((b) => b.naam));
      }
      setCentraal(c && c.bronnen.length ? c : null);
      setGezocht({ tekst: vraagTekst, filters: f, bronnen: gebruikt });
    } catch (e) {
      fout(e);
    } finally {
      setBezig(false);
    }
  };

  const totaal = (register?.resultaten.length ?? 0) + (schijf?.bestanden.length ?? 0) + (centraal?.treffers.length ?? 0);

  const voegToe = async (identificatie: string, stil = false) => {
    if (!procedure) return false;
    try {
      const v = await verbinding.voegWooToe(procedure.id, identificatie);
      setToegevoegd((n) => n + 1);
      if (!stil)
        melding({
          soort: "ok",
          tekst: v.status === "opgenomen" ? `Opgenomen in ${procedure.kenmerk ?? "het Woo-dossier"}: versie ${v.versie} staat vast. Het stuk zelf blijft waar het is.` : `Opname gevraagd aan de eigenaar (${v.eigenaar?.naam ?? v.eigenaar?.sub}).`,
        });
      return true;
    } catch (e) {
      if (!stil) fout(e);
      return false;
    }
  };
  const naWijziging = async () => {
    await laadDossier();
    if (gezocht) await zoek(gezocht.tekst.replace(/ door:"[^"]*"$/, ""), gezocht.filters);
  };

  const toevoegbaar = (register?.resultaten ?? []).filter((r) => !r.aggregatie && !r.woo);
  // Wat al in het Woo-dossier zit (ook voor treffers op de schijven en in de centrale index, die het register niet kent).
  const inWoo = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of dossier?.stukken ?? []) m.set(s.object, s.via === "verwijzing" ? `Opgenomen · versie ${s.versie}` : "in het dossier");
    for (const v of dossier?.verwijzingen ?? []) if (v.status !== "opgenomen") m.set(v.object, WOO_VERWIJZINGNAAM[v.status]);
    return m;
  }, [dossier]);
  const alles = async () => {
    setBezig(true);
    let n = 0;
    for (const r of toevoegbaar) if (await voegToe(r.identificatie, true)) n++;
    melding({ soort: "ok", tekst: `${n === 1 ? "Eén stuk" : `${n} stukken`} toegevoegd aan ${procedure?.kenmerk ?? "het Woo-dossier"}.` });
    setBezig(false);
    await naWijziging();
  };

  const legVast = async () => {
    if (!procedure || !gezocht) return;
    try {
      await verbinding.legZoekslagVast(procedure.id, {
        vraag: gezocht.tekst,
        filters: Object.fromEntries(Object.entries(gezocht.filters).filter(([, v]) => v)) as Record<string, string>,
        bronnen: gezocht.bronnen.length ? gezocht.bronnen : ["register"],
        aantal: totaal,
        toegevoegd,
      });
      setToegevoegd(0);
      melding({ soort: "ok", tekst: "De zoekslag is vastgelegd: later is te zien hoe er is gezocht (ook in de inventarislijst)." });
      await laadDossier();
    } catch (e) {
      fout(e);
    }
  };

  return (
    <section className="oa-sectie oa-zoeken" aria-label="Zoeken">
      <div className="oa-segment" role="group" aria-label="Zoekdoel">
        {(["bewerken", "woo"] as Zoekdoel[]).map((d) => (
          <button key={d} type="button" aria-pressed={doel === d} onClick={() => (setDoel(d), setRegister(null), setSchijf(null), setCentraal(null), setGezocht(null))}>
            {d === "bewerken" ? "Om te bewerken" : "Voor een Woo-verzoek"}
          </button>
        ))}
      </div>

      {woo && verzoeken.length > 0 && (
        <div className="oa-kader">
          <Heading3>Van jou verwacht</Heading3>
          {verzoeken.map((t) => (
            <Toestemming key={t.id} taak={t} verbinding={verbinding} uit={uit} melding={melding} fout={fout} klaar={() => void laadDossier()} />
          ))}
        </div>
      )}

      {woo && (
        <div className="oa-woo-balk">
          <label className="oa-klein oa-blok">
            Woo-dossier
            <select value={gekozen} onChange={(e) => (setGekozen(e.target.value), setTab("resultaten"))}>
              <option value="">Kies een Woo-verzoek</option>
              {(procedures ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.kenmerk ? `${p.kenmerk} · ` : ""}
                  {p.dossierTitel ?? "zonder naam"}
                </option>
              ))}
            </select>
          </label>
          {procedures && !procedures.length && <Paragraph small>Er loopt geen Woo-verzoek. Start de behandeling op een Woo-dossier in de module Workflow.</Paragraph>}
          {procedure && (
            <>
              <div className="oa-klein">
                Beslistermijn <b>{datum(procedure.termijn.uiterlijk)}</b>{" "}
                {dagenTot(procedure.termijn.uiterlijk) >= 0 ? (
                  <StatusBadge status={procedure.termijn.stand === "let-op" ? "warning" : "safe"}>{dagenTot(procedure.termijn.uiterlijk)} dagen resterend</StatusBadge>
                ) : (
                  <StatusBadge status="danger">termijn verstreken</StatusBadge>
                )}
              </div>
              <div className="oa-segment" role="group" aria-label="Onderdeel">
                <button type="button" aria-pressed={tab === "resultaten"} onClick={() => setTab("resultaten")}>
                  Resultaten
                </button>
                <button type="button" aria-pressed={tab === "inventaris"} onClick={() => setTab("inventaris")}>
                  Inventaris {dossier ? `(${dossier.stukken.length})` : ""}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {woo && procedure && tab === "inventaris" ? (
        <Inventaris dossier={dossier} zoekslagen={zoekslagen} procedure={procedure} verbinding={verbinding} uit={uit} melding={melding} fout={fout} naWijziging={naWijziging} />
      ) : (
        <>
          <form
            className="oa-zoekveld"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              void zoek();
            }}
          >
            <input type="search" aria-label="Zoekvraag" placeholder="Zoek op naam, kenmerk, identificatie of inhoud" value={tekst} onChange={(e) => setTekst(e.target.value)} />
            <PrimaryActionButton type="submit" disabled={uit || bezig || tekst.trim().length < 2}>
              Zoeken
            </PrimaryActionButton>
          </form>
          <details className="oa-klein">
            <summary>Zoektaal en bronnen</summary>
            <Paragraph small>
              Woorden moeten er allemaal in staan. <code>"een zin"</code> precies zo, <code>-woord</code> juist niet. Velden: <code>naam:</code>, <code>door:</code>, <code>soort:pdf</code>, <code>dossier:</code>.
            </Paragraph>
            <label className="oa-klein">
              <input type="checkbox" checked={bronnen.register} onChange={(e) => setBronnen({ ...bronnen, register: e.target.checked })} /> Register{register?.inhoudDoorzocht === false ? " (naam en kenmerken)" : " en zoekindex"}
            </label>
            {schijven && (
              <label className="oa-klein">
                <input type="checkbox" checked={bronnen.schijven} onChange={(e) => setBronnen({ ...bronnen, schijven: e.target.checked })} /> {schijven.naam} (op naam)
              </label>
            )}
            {heeftCentraal !== false && (
              <label className="oa-klein">
                <input type="checkbox" checked={bronnen.centraal} onChange={(e) => setBronnen({ ...bronnen, centraal: e.target.checked })} /> Centrale zoekindex van de gemeente
              </label>
            )}
            {woo && <Paragraph small>Persoonlijke bestanden vallen buiten de zoekslag. Een werkdocument hoort daarom niet op de persoonlijke schijf.</Paragraph>}
          </details>
          {voorstellen.length > 0 && (
            <div className="oa-chips" aria-label={register ? "Ook zoeken op" : "Zoektermen bij dit dossier"}>
              <span className="oa-klein">{register ? "Ook zoeken op" : "Zoektermen bij dit dossier"}</span>
              {voorstellen.map((t) => (
                <button key={t} type="button" className={`oa-chip${alGezocht(t) ? " gedaan" : ""}`} title={alGezocht(t) ? "Al vastgelegd in een zoekslag" : undefined} onClick={() => (setTekst(t), void zoek(t))}>
                  {alGezocht(t) ? "✓ " : ""}
                  {t}
                </button>
              ))}
            </div>
          )}

          {bezig && <Paragraph small>Zoeken…</Paragraph>}
          {gezocht && !bezig && (
            <>
              <div className="oa-rij oa-rij-wrap oa-zoekkop">
                <b>
                  {totaal} {totaal === 1 ? "resultaat" : "resultaten"}
                </b>
                <label className="oa-klein">
                  Sorteren{" "}
                  <select value={sorteren} onChange={(e) => (setSorteren(e.target.value as Zoeksortering), setTimeout(() => void zoek(), 0))}>
                    {ZOEKSORTERINGEN.map((s) => (
                      <option key={s} value={s}>
                        {ZOEKSORTERINGNAAM[s]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {woo && procedure && (
                <div className="oa-rij oa-rij-wrap">
                  <SecondaryActionButton disabled={uit || bezig || !toevoegbaar.length} onClick={() => void alles()}>
                    Alle resultaten toevoegen ({toevoegbaar.length})
                  </SecondaryActionButton>
                  <SubtleButton disabled={uit || bezig} onClick={() => void legVast()}>
                    Zoekslag vastleggen
                  </SubtleButton>
                </div>
              )}
              {register?.inhoudDoorzocht === false && register.resultaten.length > 0 && (
                <Paragraph small>Gezocht op naam, kenmerken en identificatie; de inhoud wordt hier niet doorzocht (de zoekindex staat uit).</Paragraph>
              )}
              {register?.facetten && register.facetten.length > 0 && (
                <Verfijnen facetten={register.facetten} filters={filters} zet={(f) => (setFilters(f), void zoek(tekst, f))} />
              )}
              {register && (
                <ul className="oa-zoeklijst" aria-label="Register">
                  {register.resultaten.map((r) => (
                    <li key={r.identificatie}>
                      <RegisterKaart r={r} inhoud={register.inhoudDoorzocht !== false} woo={woo} procedure={procedure} verbinding={verbinding} uit={uit || bezig} voegToe={async (id) => (await voegToe(id)) && void naWijziging()} naWijziging={naWijziging} fout={fout} />
                    </li>
                  ))}
                </ul>
              )}
              {schijf && schijven && (
                <>
                  <Heading3>
                    {schijven.naam} ({schijf.bestanden.length}
                    {schijf.compleet ? "" : "+"})
                  </Heading3>
                  {!schijf.compleet && <Paragraph small>Niet alles is doorzocht (de schijven zijn groot of traag). Maak de zoekvraag preciezer.</Paragraph>}
                  <ul className="oa-zoeklijst">
                    {schijf.bestanden.map((b) => (
                      <li key={b.id}>
                        <div className="oa-kaart">
                          <div className="oa-kaart-regel">
                            <b>{b.naam}</b> {b.isMap && <span className="oa-klein">map</span>}
                          </div>
                          <div className="oa-klein oa-kaart-regel">
                            {b.schijf ? `${b.schijf} · ` : ""}
                            {b.map}
                            {b.gewijzigd ? ` · ${datum(b.gewijzigd)}` : ""}
                          </div>
                          <div className="oa-rij oa-rij-wrap">
                            {b.identificatie && woo && procedure && inWoo.has(b.identificatie) ? (
                              <StatusBadge status="valid">{inWoo.get(b.identificatie)}</StatusBadge>
                            ) : b.identificatie ? (
                              woo && procedure && !b.isMap ? (
                                <SubtleButton disabled={uit} onClick={() => void voegToe(b.identificatie!).then((ok) => (ok ? naWijziging() : undefined))}>
                                  Toevoegen aan dossier
                                </SubtleButton>
                              ) : (
                                <StatusBadge status="safe">in het platform</StatusBadge>
                              )
                            ) : (
                              <StatusBadge status="warning">{woo ? "nog vastleggen" : "nog niet in het platform"}</StatusBadge>
                            )}
                            {schijven.openen && !b.isMap && (
                              <SubtleButton onClick={() => void schijven.openen!(b.id).catch(fout)}>Openen</SubtleButton>
                            )}
                            {schijven.tonen && <SubtleButton onClick={() => void schijven.tonen!(b.id).catch(fout)}>Toon in map</SubtleButton>}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {woo && schijf.bestanden.some((b) => !b.identificatie) && (
                    <Paragraph small>Een bestand dat nog niet in het platform staat, leg je eerst vast (Toon in map, dan Metadateren); daarna voeg je het hier toe.</Paragraph>
                  )}
                </>
              )}
              {centraal && (
                <>
                  <Heading3>Centrale zoekindex ({centraal.treffers.length})</Heading3>
                  {centraal.bronnen
                    .filter((b) => b.fout)
                    .map((b) => (
                      <Paragraph key={b.id} small>
                        {b.naam}: {b.fout}
                      </Paragraph>
                    ))}
                  <ul className="oa-zoeklijst">
                    {centraal.treffers.map((t, i) => (
                      <li key={`${t.bron}-${i}`}>
                        <div className="oa-kaart">
                          <div className="oa-kaart-regel">
                            {t.url ? (
                              <a href={t.url} target="_blank" rel="noopener noreferrer">
                                {t.titel}
                              </a>
                            ) : (
                              <b>{t.titel}</b>
                            )}
                          </div>
                          <div className="oa-klein">
                            {t.bronNaam}
                            {t.gewijzigd ? ` · ${datum(t.gewijzigd)}` : ""}
                          </div>
                          {t.fragment && <p className="oa-klein oa-fragment" dangerouslySetInnerHTML={{ __html: fragment(t.fragment) }} />}
                          {woo && procedure && t.identificatie && inWoo.has(t.identificatie) && <StatusBadge status="valid">{inWoo.get(t.identificatie)}</StatusBadge>}
                          {woo && procedure && t.identificatie && !inWoo.has(t.identificatie) && (
                            <SubtleButton disabled={uit} onClick={() => void voegToe(t.identificatie!).then((ok) => (ok ? naWijziging() : undefined))}>
                              Toevoegen aan dossier
                            </SubtleButton>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {!totaal && <Paragraph small>Niets gevonden. Probeer minder of andere woorden{Object.values(filters).some(Boolean) ? ", of minder filters" : ""}.</Paragraph>}
            </>
          )}
          {!gezocht && !bezig && (
            <Paragraph small>{woo ? "Zoek de documenten die onder het verzoek vallen. Je zoekt in zakelijke en nog niet gemetadateerde bestanden op de schijven waar je bij mag, en in het register." : "Zoek een document of dossier om verder aan te werken."}</Paragraph>
          )}
        </>
      )}
    </section>
  );
}

function Verfijnen({ facetten, filters, zet }: { facetten: Facet[]; filters: Filters; zet: (f: Filters) => void }) {
  const actief = Object.values(filters).some(Boolean);
  return (
    <details className="oa-verfijnen" open={actief}>
      <summary className="oa-klein">Verfijnen{actief ? " (filters aan)" : ""}</summary>
      {facetten
        .filter((f) => FILTERVELDEN.includes(f.veld as keyof Filters))
        .map((f) => {
          const k = f.veld as keyof Filters;
          return (
            <label key={f.veld} className="oa-klein oa-blok">
              {f.naam}
              <select value={filters[k] ?? ""} onChange={(e) => zet({ ...filters, [k]: e.target.value || undefined })}>
                <option value="">Alle</option>
                {f.waarden.map((w) => (
                  <option key={w.waarde} value={w.waarde}>
                    {k === "bescherming" ? BESCHERMINGNAAM[w.waarde as Bescherming] : w.waarde} ({w.aantal})
                  </option>
                ))}
                {filters[k] && !f.waarden.some((w) => w.waarde === filters[k]) && <option value={filters[k]}>{filters[k]}</option>}
              </select>
            </label>
          );
        })}
      {actief && (
        <SubtleButton onClick={() => zet({})} type="button">
          Filters wissen
        </SubtleButton>
      )}
    </details>
  );
}

function RegisterKaart({
  r,
  inhoud,
  woo,
  procedure,
  verbinding,
  uit,
  voegToe,
  naWijziging,
  fout,
}: {
  r: Zoekresultaat;
  /** Doorzoekt het register ook de inhoud (zoekindex)? Dan zegt "versleuteld" iets bij een stuk. */
  inhoud: boolean;
  woo: boolean;
  procedure: Procedure | null;
  verbinding: Verbinding;
  uit: boolean;
  voegToe: (id: string) => Promise<unknown>;
  naWijziging: () => Promise<void>;
  fout: (e: unknown) => void;
}) {
  const [reden, setReden] = useState<string | null>(null);
  const vertrouwelijk = r.kern?.vertrouwelijkheid && !/^(openbaar|intern)/i.test(r.kern.vertrouwelijkheid);
  const st = r.woo?.status;
  return (
    <div className={`oa-kaart${st === "opgenomen" || st === "in-dossier" ? " open" : ""}`}>
      <div className="oa-kaart-regel">
        <b>{r.titel ?? r.identificatie}</b> {r.aggregatie ? <span className="oa-klein">{r.aggregatie}</span> : r.formaat ? <span className="oa-klein">{r.formaat}</span> : null}
      </div>
      <div className="oa-klein oa-kaart-regel">
        {r.in?.titel ? `${r.in.niveau} ${r.in.titel} · ` : ""}
        {r.gewijzigd ? datum(r.gewijzigd) : ""}
        {r.gewijzigdDoor ? ` · ${r.gewijzigdDoor}` : ""}
      </div>
      {r.fragmenten.length > 0 && <p className="oa-klein oa-fragment" dangerouslySetInnerHTML={{ __html: fragment(r.fragmenten[0]!) }} />}
      {(r.bescherming?.some((b) => b !== "versleuteld" || inhoud) || r.classificatie || vertrouwelijk) && (
        <div className="oa-rij oa-rij-wrap">
          {r.classificatie && <StatusBadge status="neutral">{r.classificatie}</StatusBadge>}
          {vertrouwelijk && <StatusBadge status="warning">{r.kern!.vertrouwelijkheid}</StatusBadge>}
          {r.bescherming?.filter((b) => b !== "versleuteld" || inhoud).map((b) => (
            <StatusBadge key={b} status={b === "woo" ? "valid" : "neutral"}>
              {BESCHERMINGNAAM[b]}
            </StatusBadge>
          ))}
        </div>
      )}
      {inhoud && r.bescherming?.includes("versleuteld") && r.gevondenIn === "kenmerken" && <div className="oa-klein">Versleuteld: de inhoud staat niet in de zoekindex. Gevonden op naam of kenmerken.</div>}
      {woo && procedure && (
        <div className="oa-rij oa-rij-wrap">
          {r.aggregatie ? (
            <span className="oa-klein">Een {r.aggregatie}: neem de stukken erin op.</span>
          ) : !st ? (
            <SubtleButton disabled={uit} onClick={() => void voegToe(r.identificatie)}>
              Toevoegen aan dossier
            </SubtleButton>
          ) : st === "in-dossier" ? (
            <StatusBadge status="valid">in het dossier</StatusBadge>
          ) : (
            <>
              <StatusBadge status={st === "opgenomen" ? "valid" : st === "bezwaar" ? "danger" : "warning"}>
                {WOO_VERWIJZINGNAAM[st]}
                {st === "opgenomen" && r.woo?.versie ? ` · versie ${r.woo.versie}` : ""}
              </StatusBadge>
              {st === "bezwaar" && reden === null && <SubtleButton onClick={() => setReden("")}>Toch opnemen…</SubtleButton>}
              <SubtleButton disabled={uit} onClick={() => void verbinding.trekWooIn(procedure.id, r.identificatie).then(naWijziging, fout)}>
                Uit dossier halen
              </SubtleButton>
            </>
          )}
        </div>
      )}
      {reden !== null && (
        <div>
          <label className="oa-klein oa-blok">
            Waarom toch opnemen? (komt in het logboek)
            <textarea rows={2} value={reden} onChange={(e) => setReden(e.target.value)} />
          </label>
          <div className="oa-rij">
            <SecondaryActionButton disabled={uit || reden.trim().length < 5} onClick={() => void verbinding.neemWooOp(procedure!.id, r.identificatie, reden.trim()).then(naWijziging, fout)}>
              Opnemen
            </SecondaryActionButton>
            <SubtleButton onClick={() => setReden(null)}>Annuleren</SubtleButton>
          </div>
        </div>
      )}
    </div>
  );
}

function Toestemming({ taak, verbinding, uit, melding, fout, klaar }: { taak: Taak; verbinding: Verbinding; uit: boolean; melding: (m: Melding) => void; fout: (e: unknown) => void; klaar: () => void }) {
  const [bezwaar, setBezwaar] = useState<string | null>(null);
  const af = (status: "afgerond" | "geweigerd", uitkomst?: string) =>
    verbinding.handelTaakAf(taak.id, status, uitkomst).then(() => {
      melding({ soort: "ok", tekst: status === "afgerond" ? "Akkoord: het stuk is opgenomen." : "Je bezwaar is doorgegeven; de behandelaar beslist." });
      klaar();
    }, fout);
  return (
    <div className="oa-kaart open">
      <b>{taak.objectTitel ?? taak.titel}</b>
      <div className="oa-klein">{taak.toelichting}</div>
      {bezwaar === null ? (
        <div className="oa-rij">
          <SubtleButton disabled={uit} onClick={() => void af("afgerond")}>
            Akkoord
          </SubtleButton>
          <SubtleButton disabled={uit} onClick={() => setBezwaar("")}>
            Bezwaar…
          </SubtleButton>
        </div>
      ) : (
        <>
          <label className="oa-klein oa-blok">
            Wat is je bezwaar?
            <textarea rows={2} value={bezwaar} onChange={(e) => setBezwaar(e.target.value)} />
          </label>
          <div className="oa-rij">
            <SecondaryActionButton disabled={uit || bezwaar.trim().length < 3} onClick={() => void af("geweigerd", bezwaar.trim())}>
              Versturen
            </SecondaryActionButton>
            <SubtleButton onClick={() => setBezwaar(null)}>Annuleren</SubtleButton>
          </div>
        </>
      )}
    </div>
  );
}

function Inventaris({
  dossier,
  zoekslagen,
  procedure,
  verbinding,
  uit,
  melding,
  fout,
  naWijziging,
}: {
  dossier: { stukken: WooDossierStuk[]; verwijzingen: WooVerwijzing[] } | null;
  zoekslagen: Zoekslag[];
  procedure: Procedure;
  verbinding: Verbinding;
  uit: boolean;
  melding: (m: Melding) => void;
  fout: (e: unknown) => void;
  naWijziging: () => Promise<void>;
}) {
  if (!dossier) return <Paragraph small>Het dossier wordt geladen…</Paragraph>;
  const wachtend = dossier.verwijzingen.filter((v) => v.status !== "opgenomen");
  return (
    <div className="oa-inventaris">
      <Paragraph small>
        {dossier.stukken.length} {dossier.stukken.length === 1 ? "stuk" : "stukken"}, waarvan {dossier.stukken.filter((s) => s.via === "verwijzing").length} via een verwijzing (het stuk staat elders; de versie staat vast).
        {wachtend.length ? ` ${wachtend.length} wacht${wachtend.length === 1 ? "" : "en"} op of na de eigenaar.` : ""}
      </Paragraph>
      {!dossier.stukken.length && <Paragraph small>Nog geen documenten in dit dossier. Ga naar Resultaten en voeg documenten toe.</Paragraph>}
      <ol className="oa-zoeklijst">
        {dossier.stukken.map((s) => (
          <li key={s.object}>
            <div className="oa-kaart">
              <div className="oa-kaart-regel">
                <b>{s.titel}</b> <StatusBadge status="neutral">versie {s.versie}</StatusBadge>
                {s.nieuwereVersie ? <StatusBadge status="warning">nieuwere versie {s.nieuwereVersie}</StatusBadge> : null}
              </div>
              <div className="oa-klein">
                {s.via === "verwijzing" ? "Verwijzing" : "In het dossier"}
                {s.ontbreekt.length ? " · metadata onvolledig" : ""}
                {s.beoordeling ? ` · ${s.beoordeling.beoordeling} (${s.beoordeling.status})` : " · nog niet beoordeeld"}
              </div>
              {s.via === "verwijzing" && (
                <SubtleButton
                  disabled={uit}
                  onClick={() =>
                    void verbinding.trekWooIn(procedure.id, s.object).then(() => {
                      melding({ soort: "ok", tekst: `${s.titel} is uit het dossier gehaald. Het stuk zelf blijft staan.` });
                      return naWijziging();
                    }, fout)
                  }
                >
                  Uit dossier halen
                </SubtleButton>
              )}
            </div>
          </li>
        ))}
      </ol>
      {wachtend.length > 0 && (
        <>
          <Heading3>Bij de eigenaar</Heading3>
          <ul className="oa-zoeklijst">
            {wachtend.map((v) => (
              <li key={v.object} className="oa-klein">
                <b>{v.objectTitel}</b> · {WOO_VERWIJZINGNAAM[v.status]}
                {v.eigenaar ? ` (${v.eigenaar.naam ?? v.eigenaar.sub})` : ""}
                {v.uitkomst ? `: ${v.uitkomst}` : ""}
              </li>
            ))}
          </ul>
        </>
      )}
      <Heading3>Zoekslagen ({zoekslagen.length})</Heading3>
      {!zoekslagen.length ? (
        <Paragraph small>Nog geen zoekslag vastgelegd. Leg de zoekslag vast, zodat later te zien is hoe er is gezocht.</Paragraph>
      ) : (
        <ul className="oa-logboek">
          {zoekslagen.map((z) => (
            <li key={z.id}>
              <span className="oa-klein">
                {datum(z.op)} · {z.door.naam ?? z.door.sub}
              </span>{" "}
              “{z.vraag}” in {z.bronnen.join(", ")}: {z.aantal} resultaten, {z.toegevoegd} toegevoegd
            </li>
          ))}
        </ul>
      )}
      <Paragraph small>Lakken, beoordelen en de inventarislijst: module Workflow.</Paragraph>
    </div>
  );
}
