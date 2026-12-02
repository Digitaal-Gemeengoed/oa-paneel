import { useCallback, useEffect, useMemo, useState } from "react";
import { Heading3, Paragraph, PrimaryActionButton, SecondaryActionButton, StatusBadge, SubtleButton } from "@utrecht/component-library-react";
import {
  PROCEDURES,
  TAAKNAAM,
  TAAKSTATUSNAAM,
  TAAKUITLEG,
  stapNaam,
  vandaagInNederland,
  type Persoonsverwijzing,
  type ProcedureDetail,
  type Taak,
  type Taaksoort,
  type Taakstatus,
  type WieBenIk,
  type Werkgroep,
} from "@digitaalgemeengoed/oa-contract";
import type { ObjectMetStaat, Verbinding } from "@digitaalgemeengoed/oa-kern";
import { WooStukken } from "./WooStukken";

type Melding = { soort: "ok" | "info" | "error" | "warning"; tekst: string } | null;

const STAND: Record<string, { status: "safe" | "warning" | "danger" | "neutral" | "valid"; tekst: string }> = {
  "op-tijd": { status: "safe", tekst: "op tijd" },
  "let-op": { status: "warning", tekst: "let op" },
  "te-laat": { status: "danger", tekst: "termijn verstreken" },
  opgeschort: { status: "neutral", tekst: "opgeschort" },
  besloten: { status: "valid", tekst: "besloten" },
};

const STATUSKLEUR: Record<Taakstatus, "neutral" | "warning" | "valid" | "danger"> = { open: "warning", bezig: "neutral", afgerond: "valid", geweigerd: "danger", vervallen: "neutral" };

function lang(d?: string | null): string {
  if (!d) return "";
  const [j, m, dag] = d.slice(0, 10).split("-").map(Number) as [number, number, number];
  return `${dag} ${["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][m - 1]} ${j}`;
}

const naam = (p?: Persoonsverwijzing | null) => p?.naam ?? p?.sub ?? "";

/**
 * De module Workflow (OA-ontwerp woo): wat er van jou verwacht wordt, en bij
 * een dossier met een behandeling (Woo-verzoek) de stap, de termijn en de
 * taken. Een Woo-dossier zonder behandeling: hier start je die.
 */
export function Workflow({
  verbinding,
  wie,
  object,
  melding,
  fout,
  uit,
  zetTeller,
}: {
  verbinding: Verbinding;
  wie: WieBenIk | null;
  /** Het vastgelegde stuk of de map, als die er is. */
  object: ObjectMetStaat | null;
  melding: (m: Melding) => void;
  fout: (e: unknown) => void;
  uit: boolean;
  zetTeller?: (n: number) => void;
}) {
  const [mijn, setMijn] = useState<Taak[] | null>(null);
  const [procedure, setProcedure] = useState<ProcedureDetail | null | undefined>(undefined);
  const [vanObject, setVanObject] = useState<Taak[]>([]);
  const [werkgroepen, setWerkgroepen] = useState<Werkgroep[]>([]);
  const [medewerkers, setMedewerkers] = useState<Persoonsverwijzing[]>([]);
  const [bezig, setBezig] = useState(false);
  /** Bij een stuk in een dossier zonder behandeling: dat dossier (om er een te starten). */
  const [ouder, setOuder] = useState<ObjectMetStaat | null>(null);

  const laad = useCallback(async () => {
    try {
      const [m, p, t] = await Promise.all([
        verbinding.taken(),
        object ? verbinding.procedureVan(object.identificatie) : Promise.resolve(null),
        object && !object.aggregatie ? verbinding.taken(object.identificatie) : Promise.resolve([] as Taak[]),
      ]);
      setMijn(m);
      zetTeller?.(m.length);
      setProcedure(p);
      setVanObject(t.filter((x) => !p || x.procedure !== p.id));
      const d = !p && object && !object.aggregatie ? object.onderdeelVan?.find((x) => x.niveau === "dossier") : undefined;
      const o = d ? await verbinding.object(d.identificatie).catch(() => null) : null;
      setOuder(o);
    } catch (e) {
      setProcedure(null);
      fout(e);
    }
  }, [verbinding, object, fout, zetTeller]);

  useEffect(() => {
    void laad();
  }, [laad]);

  useEffect(() => {
    if (!procedure && !object) return;
    Promise.all([verbinding.werkgroepen(), verbinding.medewerkers()]).then(
      ([w, m]) => {
        setWerkgroepen(w);
        setMedewerkers(m);
      },
      () => undefined,
    );
  }, [verbinding, procedure, object]);

  const doe = async (werk: () => Promise<unknown>, ok: string) => {
    setBezig(true);
    try {
      await werk();
      melding({ soort: "ok", tekst: ok });
      await laad();
    } catch (e) {
      fout(e);
    } finally {
      setBezig(false);
    }
  };

  const mag = useMemo(() => {
    if (!procedure || !wie) return false;
    return wie.rollen.includes("beheerder") || [procedure.coordinator?.sub, procedure.behandelaar?.sub, procedure.aangemaaktDoor.sub].includes(wie.sub);
  }, [procedure, wie]);

  // Wat bij de getoonde behandeling hoort, staat daar al; boven alleen de rest.
  const mijnHier = mijn && (procedure ? mijn.filter((t) => t.procedure !== procedure.id) : mijn);
  const isWoo = (o: ObjectMetStaat | null | undefined) => o?.aggregatie === "dossier" && (o.metadata as Record<string, unknown>)?.soort === PROCEDURES["woo-verzoek"].dossiersoort;
  const isWooDossier = isWoo(object);
  const startDossier = isWooDossier ? object : isWoo(ouder) ? ouder : null;

  return (
    <section className="oa-sectie oa-workflow" aria-label="Workflow">
      <Heading3>Van jou verwacht</Heading3>
      {mijnHier === null ? (
        <Paragraph small>De taken worden geladen…</Paragraph>
      ) : mijnHier.length === 0 ? (
        <Paragraph small>{mijn && mijn.length > 0 ? "Je taken bij deze behandeling staan hieronder." : "Geen open taken voor jou of je werkgroep."}</Paragraph>
      ) : (
        <div className="oa-kaarten">
          {mijnHier.map((t) => (
            <TaakKaart key={t.id} taak={t} wie={wie} mag uit={uit || bezig} metContext doe={(s, u) => doe(() => verbinding.handelTaakAf(t.id, s, u), `Taak ${TAAKSTATUSNAAM[s].toLowerCase()}.`)} />
          ))}
        </div>
      )}

      {object && procedure === undefined && <Paragraph small>De behandeling wordt geladen…</Paragraph>}

      {procedure && (
        <ProcedureBlok
          p={procedure}
          wie={wie}
          mag={mag}
          object={object!}
          werkgroepen={werkgroepen}
          medewerkers={medewerkers}
          uit={uit || bezig}
          verbinding={verbinding}
          doe={doe}
          melding={melding}
          fout={fout}
          herlaad={laad}
        />
      )}

      {object && procedure === null && startDossier && (
        <StartWoo dossier={startDossier} inDossier={startDossier !== object} uit={uit || bezig} start={(g) => doe(() => verbinding.startProcedure({ dossier: startDossier.identificatie, ...g }), "De behandeling van het Woo-verzoek is gestart. De termijn loopt.")} />
      )}

      {object && procedure === null && !isWooDossier && object.aggregatie && (
        <Paragraph small>
          Een behandeling met termijnen (zoals een Woo-verzoek) hoort bij een dossier van de soort <b>Woo-dossier</b>. Leg de map vast als dossier met die soort bij <b>Metadateren</b>.
        </Paragraph>
      )}

      {object && !procedure && !object.aggregatie && (
        <>
          <Heading3>Taken bij dit stuk</Heading3>
          {vanObject.length ? (
            <div className="oa-kaarten">
              {vanObject.map((t) => (
                <TaakKaart key={t.id} taak={t} wie={wie} mag={false} uit={uit || bezig} doe={(s, u) => doe(() => verbinding.handelTaakAf(t.id, s, u), `Taak ${TAAKSTATUSNAAM[s].toLowerCase()}.`)} />
              ))}
            </div>
          ) : (
            <Paragraph small>Geen taken bij dit stuk. Staat het in een Woo-dossier, dan zie je hier de behandeling.</Paragraph>
          )}
          <NieuweTaak
            soorten={["toestemming", "metadateren", "anonimiseren", "overig"]}
            werkgroepen={werkgroepen}
            medewerkers={medewerkers}
            wie={wie}
            uit={uit || bezig}
            geef={(t) => doe(() => verbinding.geefTaak({ ...t, object: object.identificatie }), "De taak is toegewezen.")}
          />
        </>
      )}
    </section>
  );
}

function StartWoo({ dossier, inDossier, uit, start }: { dossier: ObjectMetStaat; inDossier: boolean; uit: boolean; start: (g: { ontvangen: string; kenmerk?: string; onderwerp?: string }) => void }) {
  const [ontvangen, setOntvangen] = useState(vandaagInNederland());
  const md = dossier.metadata as Record<string, unknown>;
  const [kenmerk, setKenmerk] = useState(String(md.kenmerk ?? ""));
  const [onderwerp, setOnderwerp] = useState("");
  return (
    <div className="oa-kader">
      <Heading3>Woo-verzoek behandelen</Heading3>
      <Paragraph small>
        {inDossier ? <>Dit stuk staat in het Woo-dossier <b>{String(md.naam ?? md.titel ?? "zonder naam")}</b>, dat nog geen behandeling heeft.</> : "Dit is een Woo-dossier zonder behandeling."} Start die met de datum van ontvangst: de beslistermijn (vier weken, verdagen met twee) loopt vanaf de dag erna. Daarna wijs je taken toe, bijvoorbeeld aan de afdelingen die de informatie aanleveren.
      </Paragraph>
      <label className="oa-klein oa-blok">
        Ontvangen op
        <input type="date" value={ontvangen} max={vandaagInNederland()} onChange={(e) => setOntvangen(e.target.value)} />
      </label>
      <label className="oa-klein oa-blok">
        Kenmerk (zaaknummer)
        <input type="text" value={kenmerk} maxLength={100} onChange={(e) => setKenmerk(e.target.value)} />
      </label>
      <label className="oa-klein oa-blok">
        Onderwerp van het verzoek
        <textarea rows={2} value={onderwerp} maxLength={500} onChange={(e) => setOnderwerp(e.target.value)} />
      </label>
      <div className="oa-rij">
        <PrimaryActionButton disabled={uit || !ontvangen} onClick={() => start({ ontvangen, ...(kenmerk.trim() ? { kenmerk: kenmerk.trim() } : {}), ...(onderwerp.trim() ? { onderwerp: onderwerp.trim() } : {}) })}>
          Behandeling starten
        </PrimaryActionButton>
      </div>
    </div>
  );
}

function ProcedureBlok({
  p,
  wie,
  mag,
  object,
  werkgroepen,
  medewerkers,
  uit,
  verbinding,
  doe,
  melding,
  fout,
  herlaad,
}: {
  p: ProcedureDetail;
  wie: WieBenIk | null;
  mag: boolean;
  object: ObjectMetStaat;
  werkgroepen: Werkgroep[];
  medewerkers: Persoonsverwijzing[];
  uit: boolean;
  verbinding: Verbinding;
  doe: (werk: () => Promise<unknown>, ok: string) => Promise<void>;
  melding: (m: Melding) => void;
  fout: (e: unknown) => void;
  herlaad: () => Promise<void>;
}) {
  const def = PROCEDURES[p.soort];
  const [actie, setActie] = useState<null | "verdagen" | "opschorten" | "hervatten" | "besluit">(null);
  const [tekst, setTekst] = useState("");
  const [datum, setDatum] = useState(vandaagInNederland());
  const [log, setLog] = useState(false);
  const opgeschort = p.opschortingen.some((o) => !o.tot);
  const stand = STAND[p.termijn.stand]!;
  const inDossier = object.identificatie !== p.dossier;
  const act = (a: Parameters<Verbinding["procedureActie"]>[1], g: Record<string, unknown>, ok: string) =>
    doe(async () => {
      await verbinding.procedureActie(p.id, a, g);
      setActie(null);
      setTekst("");
    }, ok);
  return (
    <>
      <Heading3>
        {def.naam}
        {p.kenmerk ? ` ${p.kenmerk}` : ""}
      </Heading3>
      {inDossier && (
        <Paragraph small>
          Dit stuk staat in het dossier <b>{p.dossierTitel ?? "zonder naam"}</b>.
        </Paragraph>
      )}
      {p.onderwerp && <Paragraph small>{p.onderwerp}</Paragraph>}
      <div className={`oa-termijn oa-termijn-${p.termijn.stand}`} role="status">
        <StatusBadge status={stand.status}>{stand.tekst}</StatusBadge> {p.termijn.uitleg}
        {p.verdaagd && <span className="oa-klein"> Verdaagd: {p.verdaagdReden}</span>}
      </div>
      <ol className="oa-stappen" aria-label="Stappen">
        {def.stappen.map((s) => {
          const nu = s.id === p.stap;
          const voorbij = def.stappen.findIndex((x) => x.id === p.stap) > def.stappen.findIndex((x) => x.id === s.id);
          return (
            <li key={s.id} className={nu ? "nu" : voorbij ? "voorbij" : ""} aria-current={nu ? "step" : undefined} title={s.uitleg}>
              {mag && !p.afgerond && !nu ? (
                <button type="button" className="oa-link" disabled={uit} onClick={() => act("stap", { stap: s.id }, `Stap: ${s.naam}.`)}>
                  {s.naam}
                </button>
              ) : (
                s.naam
              )}
            </li>
          );
        })}
      </ol>
      <Paragraph small>
        Coördinator: {naam(p.coordinator) || "—"}
        {p.behandelaar ? ` · Behandelaar: ${naam(p.behandelaar)}` : ""} · Ontvangen {lang(p.ontvangen)}
      </Paragraph>

      {mag && !p.afgerond && (
        <div className="oa-rij oa-rij-wrap">
          {p.termijn.kanVerdagen && (
            <SubtleButton disabled={uit} onClick={() => setActie(actie === "verdagen" ? null : "verdagen")}>
              Verdagen
            </SubtleButton>
          )}
          {opgeschort ? (
            <SubtleButton disabled={uit} onClick={() => setActie(actie === "hervatten" ? null : "hervatten")}>
              Termijn hervatten
            </SubtleButton>
          ) : (
            !p.besloten && (
              <SubtleButton disabled={uit} onClick={() => setActie(actie === "opschorten" ? null : "opschorten")}>
                Opschorten (zienswijze)
              </SubtleButton>
            )
          )}
          {!p.besloten && (
            <SubtleButton disabled={uit} onClick={() => setActie(actie === "besluit" ? null : "besluit")}>
              Besluit vastleggen
            </SubtleButton>
          )}
          <SubtleButton disabled={uit} onClick={() => confirm("De behandeling afronden? Open taken vervallen.") && void act("afronden", {}, "De behandeling is afgerond.")}>
            Afronden
          </SubtleButton>
        </div>
      )}
      {actie && (
        <div className="oa-kader">
          {actie === "verdagen" && (
            <label className="oa-klein oa-blok">
              Reden: de omvang of de gecompliceerdheid van de informatie (dit gaat ook naar de verzoeker). Verdagen kan tot en met {lang(p.termijn.verdagenTot)}.
              <textarea rows={2} value={tekst} onChange={(e) => setTekst(e.target.value)} />
            </label>
          )}
          {actie === "opschorten" && (
            <>
              <label className="oa-klein oa-blok">
                Opgeschort vanaf (de dag na de mededeling aan de verzoeker)
                <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
              </label>
              <label className="oa-klein oa-blok">
                Wie geeft een zienswijze?
                <input type="text" value={tekst} maxLength={500} onChange={(e) => setTekst(e.target.value)} />
              </label>
            </>
          )}
          {(actie === "hervatten" || actie === "besluit") && (
            <label className="oa-klein oa-blok">
              {actie === "hervatten" ? "Laatste dag van de opschorting (de dag van de zienswijze, of het einde van de gestelde termijn)" : "Datum van het besluit"}
              <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
            </label>
          )}
          <div className="oa-rij">
            <SecondaryActionButton
              disabled={uit || (actie === "verdagen" && tekst.trim().length < 5)}
              onClick={() =>
                actie === "verdagen"
                  ? act("verdagen", { reden: tekst.trim() }, "Verdaagd met twee weken.")
                  : actie === "opschorten"
                    ? act("opschorten", { van: datum, ...(tekst.trim() ? { reden: tekst.trim() } : {}) }, "De termijn staat stil.")
                    : actie === "hervatten"
                      ? act("hervatten", { tot: datum }, "De termijn loopt weer.")
                      : act("besluit", { datum }, "Het besluit is vastgelegd.")
              }
            >
              Vastleggen
            </SecondaryActionButton>
            <SubtleButton onClick={() => setActie(null)}>Annuleren</SubtleButton>
          </div>
        </div>
      )}

      {p.soort === "woo-verzoek" && <WooStukken p={p} wie={wie} mag={mag} uit={uit} verbinding={verbinding} doe={doe} melding={melding} fout={fout} naWijziging={() => void herlaad()} />}

      <Heading3>Taken</Heading3>
      {p.taken.length ? (
        <div className="oa-kaarten">
          {p.taken.map((t) => (
            <TaakKaart key={t.id} taak={t} wie={wie} mag={mag} uit={uit} doe={(s, u) => doe(() => verbinding.handelTaakAf(t.id, s, u), `Taak ${TAAKSTATUSNAAM[s].toLowerCase()}.`)} />
          ))}
        </div>
      ) : (
        <Paragraph small>Nog geen taken. Begin met het vergaren van de informatie: wijs dat toe aan de afdelingen die erover gaan.</Paragraph>
      )}
      {!p.afgerond && (
        <NieuweTaak
          soorten={def.taken}
          werkgroepen={werkgroepen}
          medewerkers={medewerkers}
          wie={wie}
          uit={uit}
          bijStuk={inDossier ? object.identificatie : null}
          uiterlijk={p.termijn.uiterlijk}
          geef={(t) => doe(() => verbinding.geefTaak({ ...t, procedure: p.id, object: t.object ?? p.dossier }), "De taak is toegewezen.")}
        />
      )}

      <button type="button" className="oa-link oa-klein" aria-expanded={log} onClick={() => setLog(!log)}>
        {log ? "Logboek verbergen" : `Logboek (${p.logboek.length})`}
      </button>
      {log && (
        <ul className="oa-logboek">
          {p.logboek.map((l, i) => (
            <li key={i}>
              <span className="oa-klein">
                {lang(l.op)} {l.op.slice(11, 16)} · {naam(l.door)}
              </span>{" "}
              {l.tekst}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function TaakKaart({ taak: t, wie, mag, uit, doe, metContext }: { taak: Taak; wie: WieBenIk | null; mag: boolean; uit: boolean; doe: (s: Taakstatus, uitkomst?: string) => void; metContext?: boolean }) {
  const [weiger, setWeiger] = useState(false);
  const [reden, setReden] = useState("");
  const open = t.status === "open" || t.status === "bezig";
  const vandaag = vandaagInNederland();
  const laat = open && t.deadline && t.deadline < vandaag;
  // Wie mag de taak afhandelen: wie haar heeft (een werkgroep toetst het platform), wie haar gaf, of de coördinator.
  const kan = open && (mag || metContext || t.aan.id === wie?.sub || t.aangemaaktDoor.sub === wie?.sub || t.aan.soort === "werkgroep");
  return (
    <div className={`oa-kaart${open ? " open" : " klaar"}`}>
      <div className="oa-kaart-regel">
        <b>{t.titel}</b> <StatusBadge status={STATUSKLEUR[t.status]}>{TAAKSTATUSNAAM[t.status]}</StatusBadge>
        {laat && <StatusBadge status="danger">te laat</StatusBadge>}
      </div>
      <div className="oa-klein oa-kaart-regel">
        {t.aan.soort === "werkgroep" ? "Werkgroep " : ""}
        {t.aan.naam ?? t.aan.id}
        {t.deadline ? ` · uiterlijk ${lang(t.deadline)}` : ""}
        {metContext && t.procedureKenmerk ? ` · Woo ${t.procedureKenmerk}` : ""}
        {t.objectTitel ? ` · ${t.objectTitel}` : ""}
      </div>
      {t.toelichting && <div className="oa-klein oa-kaart-regel">{t.toelichting}</div>}
      {!t.toelichting && open && TAAKUITLEG[t.soort] && <div className="oa-klein oa-kaart-regel">{TAAKUITLEG[t.soort]}</div>}
      {t.uitkomst && <div className="oa-klein oa-kaart-regel">Uitkomst: {t.uitkomst}</div>}
      {kan && !weiger && (
        <div className="oa-rij oa-rij-wrap">
          {t.status === "open" && (
            <SubtleButton disabled={uit} onClick={() => doe("bezig")}>
              Ik pak het op
            </SubtleButton>
          )}
          <SubtleButton disabled={uit} onClick={() => doe("afgerond", prompt("Wat is de uitkomst? (mag leeg)") ?? undefined)}>
            {t.soort === "toestemming" ? "Akkoord" : "Afgerond"}
          </SubtleButton>
          <SubtleButton disabled={uit} onClick={() => setWeiger(true)}>
            {t.soort === "toestemming" ? "Bezwaar" : "Weigeren"}
          </SubtleButton>
        </div>
      )}
      {weiger && (
        <div>
          <label className="oa-klein oa-blok">
            {t.soort === "toestemming" ? "Wat is je bezwaar? De behandelaar beslist." : "Waarom weiger je de taak?"}
            <textarea rows={2} value={reden} onChange={(e) => setReden(e.target.value)} />
          </label>
          <div className="oa-rij">
            <SecondaryActionButton disabled={uit || reden.trim().length < 3} onClick={() => doe("geweigerd", reden.trim())}>
              Versturen
            </SecondaryActionButton>
            <SubtleButton onClick={() => setWeiger(false)}>Annuleren</SubtleButton>
          </div>
        </div>
      )}
    </div>
  );
}

function NieuweTaak({
  soorten,
  werkgroepen,
  medewerkers,
  wie,
  uit,
  bijStuk,
  uiterlijk,
  geef,
}: {
  soorten: Taaksoort[];
  werkgroepen: Werkgroep[];
  medewerkers: Persoonsverwijzing[];
  wie: WieBenIk | null;
  uit: boolean;
  /** In een dossier: het stuk dat open is (dan kan de taak ook over alleen dit stuk gaan). */
  bijStuk?: string | null;
  uiterlijk?: string;
  geef: (t: { soort: Taaksoort; titel?: string; toelichting?: string; aan: Taak["aan"]; deadline?: string | null; object?: string | null }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [soort, setSoort] = useState<Taaksoort>(soorten[0]!);
  const [titel, setTitel] = useState("");
  const [toelichting, setToelichting] = useState("");
  const [aan, setAan] = useState("");
  const [deadline, setDeadline] = useState("");
  const [opStuk, setOpStuk] = useState(false);
  const opties = [
    ...(wie ? [{ waarde: `m:${wie.sub}`, label: `Mijzelf (${wie.naam})` }] : []),
    ...werkgroepen.map((w) => ({ waarde: `w:${w.id}`, label: `Werkgroep ${w.naam}` })),
    ...medewerkers.filter((m) => m.sub !== wie?.sub).map((m) => ({ waarde: `m:${m.sub}`, label: m.naam ?? m.sub })),
  ];
  if (!open)
    return (
      <div className="oa-rij">
        <SecondaryActionButton disabled={uit} onClick={() => setOpen(true)}>
          Taak toewijzen
        </SecondaryActionButton>
      </div>
    );
  const kies = opties.find((o) => o.waarde === aan);
  return (
    <div className="oa-kader">
      <Heading3>Taak toewijzen</Heading3>
      <label className="oa-klein oa-blok">
        Soort taak
        <select value={soort} onChange={(e) => setSoort(e.target.value as Taaksoort)}>
          {soorten.map((s) => (
            <option key={s} value={s}>
              {TAAKNAAM[s]}
            </option>
          ))}
        </select>
      </label>
      {TAAKUITLEG[soort] && <Paragraph small>{TAAKUITLEG[soort]}</Paragraph>}
      <label className="oa-klein oa-blok">
        Aan
        <select value={aan} onChange={(e) => setAan(e.target.value)}>
          <option value="">Kies…</option>
          {opties.map((o) => (
            <option key={o.waarde} value={o.waarde}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {medewerkers.length < 2 && <Paragraph small>De keuzelijst kent de medewerkers die de assistent al gebruikten, en de werkgroepen uit het beheerportaal.</Paragraph>}
      <label className="oa-klein oa-blok">
        Titel (mag leeg: dan de soort)
        <input type="text" value={titel} maxLength={200} onChange={(e) => setTitel(e.target.value)} />
      </label>
      <label className="oa-klein oa-blok">
        Toelichting, bijvoorbeeld welke informatie je zoekt
        <textarea rows={3} value={toelichting} maxLength={2000} onChange={(e) => setToelichting(e.target.value)} />
      </label>
      <label className="oa-klein oa-blok">
        Uiterlijk{uiterlijk ? ` (de beslistermijn loopt tot ${lang(uiterlijk)})` : ""}
        <input type="date" value={deadline} max={uiterlijk} onChange={(e) => setDeadline(e.target.value)} />
      </label>
      {bijStuk && (
        <label className="oa-klein">
          <input type="checkbox" checked={opStuk} onChange={(e) => setOpStuk(e.target.checked)} /> Alleen over dit stuk (anders over het hele dossier)
        </label>
      )}
      <div className="oa-rij">
        <PrimaryActionButton
          disabled={uit || !kies}
          onClick={() => {
            const [s, id] = [aan.slice(0, 1), aan.slice(2)];
            geef({
              soort,
              ...(titel.trim() ? { titel: titel.trim() } : {}),
              ...(toelichting.trim() ? { toelichting: toelichting.trim() } : {}),
              aan: { soort: s === "w" ? "werkgroep" : "medewerker", id, naam: kies!.label.replace(/^Werkgroep |^Mijzelf \((.*)\)$/, "$1") },
              deadline: deadline || null,
              ...(bijStuk && opStuk ? { object: bijStuk } : {}),
            });
            setOpen(false);
            setTitel("");
            setToelichting("");
            setAan("");
            setDeadline("");
          }}
        >
          Toewijzen
        </PrimaryActionButton>
        <SubtleButton onClick={() => setOpen(false)}>Annuleren</SubtleButton>
      </div>
    </div>
  );
}
