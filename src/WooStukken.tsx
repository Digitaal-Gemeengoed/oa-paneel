import { useCallback, useEffect, useMemo, useState } from "react";
import { Heading3, Paragraph, PrimaryActionButton, SecondaryActionButton, StatusBadge, SubtleButton } from "@utrecht/component-library-react";
import {
  WOO_BEOORDELINGNAAM,
  WOO_GROND,
  WOO_GRONDEN,
  vandaagInNederland,
  type Objecttype,
  type ProcedureDetail,
  type WieBenIk,
  type WooBeoordeling,
  type WooDossierStuk,
  type WooExtra,
  type WooKeuzes,
} from "@digitaalgemeengoed/oa-contract";
import { metadateren, woo, type Verbinding, type Veld, type WooConcept } from "@digitaalgemeengoed/oa-kern";
import { SOORTNAAM } from "./Anonimiseren";

type Doe = (werk: () => Promise<unknown>, ok: string) => Promise<void>;

const grondLabel = (code: string) => `${code} ${WOO_GROND[code]?.naam ?? ""}`.trim();

/** Een bestand in de browser bewaren (csv) of tonen (html). */
function geefBestand(inhoud: string, type: string, naam: string, openen: boolean) {
  const url = URL.createObjectURL(new Blob([inhoud], { type }));
  if (openen) window.open(url, "_blank", "noopener");
  else {
    const a = document.createElement("a");
    a.href = url;
    a.download = naam;
    document.body.append(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * De stukken van een Woo-dossier (OA-ontwerp woo, fase 2): metadata in één
 * keer aanvullen, alles lakken als concept, per stuk beoordelen (grond per
 * passage, toevoegen wat de herkenning miste), bevestigen door een ander, en
 * de inventarislijst.
 */
export function WooStukken({
  p,
  wie,
  mag,
  uit,
  verbinding,
  doe,
  melding,
  fout,
  naWijziging,
}: {
  p: ProcedureDetail;
  wie: WieBenIk | null;
  /** Coördinator, behandelaar, wie startte of beheerder (taakhouders mogen ook beoordelen; het platform toetst). */
  mag: boolean;
  uit: boolean;
  verbinding: Verbinding;
  doe: Doe;
  melding: (m: { soort: "ok" | "info" | "error" | "warning"; tekst: string } | null) => void;
  fout: (e: unknown) => void;
  naWijziging: () => void;
}) {
  const [stukken, setStukken] = useState<WooDossierStuk[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [batch, setBatch] = useState<string | null>(null);
  const [metadata, setMetadata] = useState(false);

  const laad = useCallback(async () => {
    try {
      setStukken(await verbinding.wooStukken(p.id));
    } catch (e) {
      fout(e);
    }
  }, [verbinding, p.id, fout]);
  useEffect(() => {
    void laad();
  }, [laad]);

  const herlaad = async () => {
    await laad();
    naWijziging();
  };

  const s = stukken ?? [];
  const teLakken = s.filter((x) => !x.beoordeling || x.beoordeling.verouderd);
  const onvolledig = s.filter((x) => x.ontbreekt.length);
  const concepten = s.filter((x) => x.beoordeling?.status === "concept" && !x.beoordeling.verouderd);
  const bevestigd = s.filter((x) => x.beoordeling?.status === "bevestigd" && !x.beoordeling.verouderd);
  const vanAnder = concepten.filter((x) => x.beoordeling!.beoordeeldDoor.sub !== wie?.sub);
  const afgerond = !!p.afgerond;

  const lakAlles = async () => {
    setBatch(`0 van ${teLakken.length}`);
    try {
      const r = await woo.lakAlles(verbinding, p.id, teLakken, (klaar, totaal, stuk, f) => setBatch(`${klaar} van ${totaal}${f ? ` (${stuk.titel}: ${f})` : ""}`));
      melding({
        soort: r.mislukt.length ? "warning" : "ok",
        tekst: `${r.gelukt} ${r.gelukt === 1 ? "stuk" : "stukken"} gelakt als concept.${r.mislukt.length ? ` Niet gelukt: ${r.mislukt.map((m) => `${m.stuk.titel} (${m.fout})`).join("; ")}.` : ""} Kijk elk stuk na en vraag daarna een ander om te bevestigen.`,
      });
    } catch (e) {
      fout(e);
    } finally {
      setBatch(null);
      await herlaad();
    }
  };

  const bevestigAlles = () =>
    doe(async () => {
      for (const x of vanAnder) await verbinding.bevestigWooStuk(p.id, x.object);
      await herlaad();
    }, `${vanAnder.length === 1 ? "Eén beoordeling" : `${vanAnder.length} beoordelingen`} bevestigd.`);

  const inventaris = async (formaat: "csv" | "html") => {
    try {
      const t = await verbinding.wooInventaris(p.id, formaat);
      geefBestand(t, formaat === "csv" ? "text/csv;charset=utf-8" : "text/html;charset=utf-8", `inventarislijst${p.kenmerk ? `-${p.kenmerk}` : ""}.${formaat}`, formaat === "html");
    } catch (e) {
      fout(e);
    }
  };

  const inventarisVastleggen = () =>
    doe(async () => {
      const html = await verbinding.wooInventaris(p.id, "html");
      const type = await verbinding.objecttype("document");
      const voorbeeld = s.find((x) => !x.ontbreekt.length);
      const basis = voorbeeld ? (await verbinding.object(voorbeeld.object)).metadata : {};
      const titel = `Inventarislijst Woo-verzoek${p.kenmerk ? ` ${p.kenmerk}` : ""}`;
      const md: Record<string, unknown> = {};
      for (const v of metadateren.velden(type)) {
        if (v.rol === "titel") md[v.naam] = titel;
        else if (v.rol === "datum") md[v.naam] = vandaagInNederland();
        else if (v.rol === "auteur") md[v.naam] = wie?.naam ?? "";
        else if (v.rol === "omschrijving") md[v.naam] = `Bijlage bij het besluit op het Woo-verzoek${p.onderwerp ? `: ${p.onderwerp}` : ""}.`;
        else if (basis[v.naam] !== undefined) md[v.naam] = basis[v.naam];
      }
      const o = await verbinding.maakObject("document", md, { formaat: "html", mediaType: "text/html", codering: "tekst", data: html });
      await verbinding.zetOnderdeelVan(o.identificatie, p.dossier);
      // De lijst zelf gaat openbaar mee met het besluit.
      await verbinding.bewaarWooStuk(p.id, o.identificatie, { versie: o.versies.at(-1)!.nummer, beoordeling: "openbaar", toelichting: "De inventarislijst bij het besluit." });
      await herlaad();
    }, "De inventarislijst staat als stuk in het dossier (beoordeeld als openbaar; een ander bevestigt).");

  return (
    <div className="oa-woo-stukken">
      <Heading3>Stukken {stukken ? `(${s.length})` : ""}</Heading3>
      {stukken === null ? (
        <Paragraph small>De stukken worden geladen…</Paragraph>
      ) : !s.length ? (
        <Paragraph small>Het dossier heeft nog geen stukken. Zet de stukken in de map van het dossier (in de verkenner), of laat ze aanleveren met een taak Informatie vergaren.</Paragraph>
      ) : (
        <>
          <Paragraph small>
            {onvolledig.length ? `${onvolledig.length} met onvolledige metadata · ` : ""}
            {teLakken.length} nog te lakken · {concepten.length} concept · {bevestigd.length} bevestigd
          </Paragraph>
          {!afgerond && (
            <div className="oa-rij oa-rij-wrap">
              {onvolledig.length > 0 && (
                <SecondaryActionButton disabled={uit || !!batch} onClick={() => setMetadata(!metadata)}>
                  Metadata aanvullen ({onvolledig.length})
                </SecondaryActionButton>
              )}
              {teLakken.length > 0 && (
                <SecondaryActionButton disabled={uit || !!batch} onClick={() => void lakAlles()}>
                  Alles lakken ({teLakken.length})
                </SecondaryActionButton>
              )}
              {vanAnder.length > 0 && (
                <SecondaryActionButton disabled={uit || !!batch} onClick={() => void bevestigAlles()}>
                  Bevestigen ({vanAnder.length})
                </SecondaryActionButton>
              )}
            </div>
          )}
          {batch && (
            <div className="oa-kader" role="status">
              Lakken: {batch}. Elk stuk wordt gelezen, de persoonsgegevens herkend en gelakt met de voorgestelde grond.
            </div>
          )}
          {metadata && (
            <MetadataAanvullen
              stukken={onvolledig}
              verbinding={verbinding}
              uit={uit}
              klaar={async (n) => {
                setMetadata(false);
                if (n) {
                  melding({ soort: "ok", tekst: `Metadata aangevuld bij ${n === 1 ? "één stuk" : `${n} stukken`}.` });
                  await herlaad();
                }
              }}
              fout={fout}
            />
          )}
          <ul className="oa-woo-lijst">
            {s.map((x) => (
              <li key={x.object}>
                <StukRegel
                  stuk={x}
                  wie={wie}
                  open={open === x.object}
                  wissel={() => setOpen(open === x.object ? null : x.object)}
                  p={p}
                  verbinding={verbinding}
                  uit={uit || !!batch || afgerond}
                  doe={doe}
                  herlaad={herlaad}
                />
              </li>
            ))}
          </ul>
          {concepten.length > 0 && !vanAnder.length && (
            <Paragraph small>Jouw concepten bevestigt een ander (vier ogen). Wijs daarvoor hieronder een taak Anonimisering bevestigen toe.</Paragraph>
          )}
          <div className="oa-rij oa-rij-wrap">
            <SubtleButton disabled={uit} onClick={() => void inventaris("html")}>
              Inventarislijst bekijken
            </SubtleButton>
            <SubtleButton disabled={uit} onClick={() => void inventaris("csv")}>
              Als CSV
            </SubtleButton>
            {mag && !afgerond && (
              <SubtleButton disabled={uit || !!batch} onClick={() => void inventarisVastleggen()}>
                In het dossier vastleggen
              </SubtleButton>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StukRegel({
  stuk: x,
  wie,
  open,
  wissel,
  p,
  verbinding,
  uit,
  doe,
  herlaad,
}: {
  stuk: WooDossierStuk;
  wie: WieBenIk | null;
  open: boolean;
  wissel: () => void;
  p: ProcedureDetail;
  verbinding: Verbinding;
  uit: boolean;
  doe: Doe;
  herlaad: () => Promise<void>;
}) {
  const b = x.beoordeling;
  return (
    <div className={`oa-kaart${open ? " open" : ""}`}>
      <button type="button" className="oa-kaart-kop" aria-expanded={open} onClick={wissel}>
        <b>{x.titel}</b>
        {x.formaat && <span className="oa-klein">{x.formaat}</span>}
        {x.ontbreekt.length > 0 && <StatusBadge status="warning">metadata</StatusBadge>}
        {!b ? (
          <StatusBadge status="neutral">niet beoordeeld</StatusBadge>
        ) : b.verouderd ? (
          <StatusBadge status="warning">nieuwe versie</StatusBadge>
        ) : (
          <>
            <StatusBadge status={b.beoordeling === "niet-openbaar" ? "danger" : b.beoordeling === "deels-openbaar" ? "warning" : "safe"}>{WOO_BEOORDELINGNAAM[b.beoordeling].toLowerCase()}</StatusBadge>
            <StatusBadge status={b.status === "bevestigd" ? "valid" : "neutral"}>{b.status}</StatusBadge>
          </>
        )}
      </button>
      {b && !open && (
        <div className="oa-klein oa-kaart-regel">
          {b.passages.length ? `${b.passages.reduce((n, q) => n + q.aantal, 0)} gelakt · ${[...new Set(b.passages.map((q) => q.grond))].join(", ")}` : b.gronden.join(", ")}
          {b.status === "bevestigd" ? ` · bevestigd door ${b.bevestigdDoor?.naam ?? b.bevestigdDoor?.sub}` : ` · door ${b.beoordeeldDoor.naam ?? b.beoordeeldDoor.sub}`}
        </div>
      )}
      {open && <Beoordelen stuk={x} wie={wie} p={p} verbinding={verbinding} uit={uit} doe={doe} herlaad={herlaad} />}
    </div>
  );
}

function Beoordelen({ stuk, wie, p, verbinding, uit, doe, herlaad }: { stuk: WooDossierStuk; wie: WieBenIk | null; p: ProcedureDetail; verbinding: Verbinding; uit: boolean; doe: Doe; herlaad: () => Promise<void> }) {
  const b = stuk.beoordeling;
  const [concept, setConcept] = useState<WooConcept | null>(null);
  const [laadFout, setLaadFout] = useState<string | null>(null);
  const [keuzes, setKeuzes] = useState<WooKeuzes>(b?.keuzes ?? {});
  const [extra, setExtra] = useState<WooExtra[]>(b?.extra ?? []);
  const [soort, setSoort] = useState<"auto" | WooBeoordeling>(b && (b.beoordeling === "niet-openbaar" || b.beoordeling === "reeds-openbaar") ? b.beoordeling : "auto");
  const [gronden, setGronden] = useState<string[]>(b?.gronden ?? []);
  const [toelichting, setToelichting] = useState(b?.toelichting ?? "");
  const [nieuw, setNieuw] = useState<WooExtra>({ tekst: "", grond: "5.1.2.e" });
  const [voorbeeld, setVoorbeeld] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  const bereken = useCallback(
    async (k: WooKeuzes, e: WooExtra[]) => {
      setBezig(true);
      try {
        const c = await woo.maakConcept(verbinding, stuk, k, e);
        setConcept(c);
        setLaadFout(null);
        return c;
      } catch (err) {
        setLaadFout((err as Error).message);
        return null;
      } finally {
        setBezig(false);
      }
    },
    [verbinding, stuk],
  );
  useEffect(() => {
    void bereken(b?.keuzes ?? {}, b?.extra ?? []);
    // Alleen bij openen; daarna op verzoek.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zet = (ph: string, g: string | null, voorstel: string | null) =>
    setKeuzes((k) => {
      const n = { ...k };
      if (g === voorstel) delete n[ph];
      else n[ph] = g;
      return n;
    });

  // Bevestigen geldt het opgeslagen concept; wie iets wijzigt, slaat eerst op.
  const gewijzigd = JSON.stringify([keuzes, extra, toelichting.trim() || null]) !== JSON.stringify([b?.keuzes ?? {}, b?.extra ?? [], b?.toelichting ?? null]);

  const opslaan = () =>
    doe(async () => {
      const c = await bereken(keuzes, extra);
      if (!c) throw new Error("Het concept kon niet worden gemaakt.");
      await woo.legConceptVast(verbinding, p.id, c, {
        keuzes,
        extra,
        ...(soort !== "auto" ? { beoordeling: soort, gronden: soort === "niet-openbaar" ? gronden : [] } : {}),
        toelichting: toelichting.trim() || null,
      });
      await herlaad();
    }, "Concept opgeslagen. Een ander bevestigt het.");

  const toon = async () => {
    if (voorbeeld !== null) return setVoorbeeld(null);
    try {
      if (b?.status === "bevestigd" && !b.verouderd && b.beoordeling === "deels-openbaar") setVoorbeeld(await verbinding.geanonimiseerdeHtml(stuk.object, b.versie));
      else setVoorbeeld((await bereken(keuzes, extra))?.html ?? "<p><em>Niets gelakt.</em></p>");
    } catch (e) {
      setLaadFout((e as Error).message);
    }
  };

  const magBevestigen = b && b.status === "concept" && !b.verouderd && b.beoordeeldDoor.sub !== wie?.sub;
  const kandidaten = concept?.kandidaten ?? [];

  return (
    <div className="oa-woo-beoordelen">
      {laadFout && <Paragraph small>Niet gelukt: {laadFout}</Paragraph>}
      {!concept && !laadFout && <Paragraph small>De assistent leest het stuk en zoekt persoonsgegevens…</Paragraph>}
      {concept && (
        <>
          <Paragraph small>
            Versie {stuk.versie}
            {stuk.formaat === "pdf" ? " (de tekst uit de PDF; de gelakte versie wordt een nieuwe PDF/A zonder de gelakte tekst)" : ""}. Herkend met {concept.motor}.
          </Paragraph>
          {kandidaten.length ? (
            <table className="oa-woo-passages">
              <thead>
                <tr>
                  <th scope="col">Lakken</th>
                  <th scope="col">Passage</th>
                  <th scope="col">Grond</th>
                </tr>
              </thead>
              <tbody>
                {kandidaten.map((k) => {
                  const g = k.plaatshouder in keuzes ? keuzes[k.plaatshouder]! : k.voorstel;
                  return (
                    <tr key={k.plaatshouder}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${k.plaatshouder} lakken`}
                          checked={!!g}
                          disabled={uit}
                          onChange={(e) => zet(k.plaatshouder, e.target.checked ? (k.voorstel ?? "5.1.2.e") : null, k.voorstel)}
                        />
                      </td>
                      <td>
                        <span className="oa-woo-waarde">{k.tekst}</span>
                        <div className="oa-klein">
                          {k.plaatshouder} · {SOORTNAAM[k.soort]}
                          {k.aantal > 1 ? ` · ${k.aantal}×` : ""}
                          {k.extra ? " · toegevoegd" : ""}
                        </div>
                      </td>
                      <td>
                        <select aria-label={`Grond voor ${k.plaatshouder}`} value={g ?? ""} disabled={uit || !g} onChange={(e) => zet(k.plaatshouder, e.target.value, k.voorstel)}>
                          {!g && <option value="">—</option>}
                          {WOO_GRONDEN.map((x) => (
                            <option key={x.code} value={x.code} title={x.omschrijving}>
                              {grondLabel(x.code)}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <Paragraph small>Geen persoonsgegevens gevonden.</Paragraph>
          )}
          <details>
            <summary className="oa-klein">Iets lakken wat de assistent miste</summary>
            {extra.length > 0 && (
              <ul className="oa-logboek">
                {extra.map((e, i) => (
                  <li key={i}>
                    “{e.tekst}” · {e.grond}{" "}
                    <button type="button" className="oa-link oa-klein" onClick={() => setExtra(extra.filter((_, j) => j !== i))}>
                      weghalen
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label className="oa-klein oa-blok">
              Tekst (overal in het stuk)
              <input type="text" value={nieuw.tekst} maxLength={500} onChange={(e) => setNieuw({ ...nieuw, tekst: e.target.value })} />
            </label>
            <label className="oa-klein oa-blok">
              Grond
              <select value={nieuw.grond} onChange={(e) => setNieuw({ ...nieuw, grond: e.target.value })}>
                {WOO_GRONDEN.map((x) => (
                  <option key={x.code} value={x.code}>
                    {grondLabel(x.code)}
                  </option>
                ))}
              </select>
            </label>
            <SubtleButton
              disabled={uit || nieuw.tekst.trim().length < 2}
              onClick={() => {
                setExtra([...extra, { tekst: nieuw.tekst.trim(), grond: nieuw.grond }]);
                setNieuw({ ...nieuw, tekst: "" });
              }}
            >
              Toevoegen
            </SubtleButton>
          </details>
          <label className="oa-klein oa-blok">
            Beoordeling
            <select value={soort} disabled={uit} onChange={(e) => setSoort(e.target.value as typeof soort)}>
              <option value="auto">Openbaar, of deels openbaar als er iets gelakt is</option>
              <option value="niet-openbaar">Niet openbaar (het hele stuk)</option>
              <option value="reeds-openbaar">Reeds openbaar</option>
            </select>
          </label>
          {soort === "niet-openbaar" && (
            <fieldset className="oa-velden">
              <legend className="oa-klein">Weigeringsgronden</legend>
              {WOO_GRONDEN.map((x) => (
                <label key={x.code} className="oa-klein" title={x.omschrijving}>
                  <input type="checkbox" checked={gronden.includes(x.code)} onChange={(e) => setGronden(e.target.checked ? [...gronden, x.code] : gronden.filter((y) => y !== x.code))} /> {grondLabel(x.code)}
                </label>
              ))}
            </fieldset>
          )}
          <label className="oa-klein oa-blok">
            {soort === "reeds-openbaar" ? "Waar het al openbaar is (link of vindplaats)" : "Toelichting (komt in de inventarislijst)"}
            <textarea rows={2} value={toelichting} maxLength={2000} onChange={(e) => setToelichting(e.target.value)} />
          </label>
          <div className="oa-rij oa-rij-wrap">
            <PrimaryActionButton disabled={uit || bezig || (soort === "niet-openbaar" && !gronden.length)} onClick={() => void opslaan()}>
              {b ? "Concept bijwerken" : "Concept opslaan"}
            </PrimaryActionButton>
            <SubtleButton disabled={bezig} onClick={() => void toon()} aria-expanded={voorbeeld !== null}>
              {voorbeeld !== null ? "Voorbeeld sluiten" : b?.status === "bevestigd" ? "Gelakte versie" : "Voorbeeld"}
            </SubtleButton>
            {magBevestigen && (
              <SecondaryActionButton
                disabled={uit || gewijzigd}
                title={gewijzigd ? "Je hebt iets gewijzigd: sla eerst het concept op (dan bevestigt een ander)." : undefined}
                onClick={() => void doe(async () => (await verbinding.bevestigWooStuk(p.id, stuk.object), await herlaad()), "Bevestigd.")}
              >
                Bevestigen
              </SecondaryActionButton>
            )}
          </div>
          {voorbeeld !== null && <iframe className="oa-woo-voorbeeld" title={`Gelakte versie van ${stuk.titel}`} sandbox="" srcDoc={voorbeeld} />}
        </>
      )}
    </div>
  );
}

/**
 * De verplichte metadata die bij stukken in het dossier ontbreekt, in één
 * keer: elk veld één keer invullen, het komt bij de stukken waar het leeg is.
 */
function MetadataAanvullen({
  stukken,
  verbinding,
  uit,
  klaar,
  fout,
}: {
  stukken: WooDossierStuk[];
  verbinding: Verbinding;
  uit: boolean;
  klaar: (n: number) => void | Promise<void>;
  fout: (e: unknown) => void;
}) {
  const [velden, setVelden] = useState<Veld[] | null>(null);
  const [waarden, setWaarden] = useState<Record<string, string>>({});
  const [bezig, setBezig] = useState(false);
  const typen = useMemo(() => new Map<string, Objecttype>(), []);

  useEffect(() => {
    (async () => {
      const alle = new Map<string, Veld>();
      for (const s of stukken) {
        const o = await verbinding.object(s.object);
        const sleutel = `${o.objecttype.naam}@${o.objecttype.versie}`;
        if (!typen.has(sleutel)) typen.set(sleutel, await verbinding.objecttype(o.objecttype.naam, o.objecttype.versie));
        for (const v of metadateren.velden(typen.get(sleutel)!)) if (s.ontbreekt.includes(v.naam) && !alle.has(v.naam)) alle.set(v.naam, v);
      }
      setVelden([...alle.values()]);
    })().catch(fout);
  }, [stukken, verbinding, typen, fout]);

  const pasToe = async () => {
    setBezig(true);
    let n = 0;
    try {
      for (const s of stukken) {
        const o = await verbinding.object(s.object);
        const nieuw = { ...o.metadata };
        let iets = false;
        for (const k of s.ontbreekt) {
          const w = waarden[k]?.trim();
          if (w) {
            nieuw[k] = w;
            iets = true;
          }
        }
        if (iets) {
          await verbinding.legMetadataVast(s.object, nieuw, o.volgnummer);
          n++;
        }
      }
      await klaar(n);
    } catch (e) {
      fout(e);
      await klaar(n);
    } finally {
      setBezig(false);
    }
  };

  return (
    <div className="oa-kader">
      <Heading3>Metadata aanvullen</Heading3>
      <Paragraph small>
        Bij {stukken.length === 1 ? "één stuk" : `${stukken.length} stukken`} ontbreken verplichte velden. Vul een veld één keer in: het komt bij elk stuk waar het nog leeg is. Wat al is ingevuld, blijft.
      </Paragraph>
      {velden === null ? (
        <Paragraph small>De velden worden geladen…</Paragraph>
      ) : (
        velden.map((v) => (
          <label key={v.naam} className="oa-klein oa-blok">
            {v.label} <span className="oa-klein">({stukken.filter((s) => s.ontbreekt.includes(v.naam)).length})</span>
            {v.soort === "keuze" && v.opties ? (
              <select value={waarden[v.naam] ?? ""} onChange={(e) => setWaarden({ ...waarden, [v.naam]: e.target.value })}>
                <option value="">Kies…</option>
                {v.opties.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : v.soort === "lange-tekst" ? (
              <textarea rows={2} value={waarden[v.naam] ?? ""} onChange={(e) => setWaarden({ ...waarden, [v.naam]: e.target.value })} />
            ) : (
              <input type={v.soort === "datum" ? "date" : "text"} value={waarden[v.naam] ?? ""} maxLength={v.maxLengte} onChange={(e) => setWaarden({ ...waarden, [v.naam]: e.target.value })} />
            )}
          </label>
        ))
      )}
      <div className="oa-rij">
        <PrimaryActionButton disabled={uit || bezig || !Object.values(waarden).some((w) => w.trim())} onClick={() => void pasToe()}>
          Aanvullen
        </PrimaryActionButton>
        <SubtleButton onClick={() => void klaar(0)}>Annuleren</SubtleButton>
      </div>
    </div>
  );
}
