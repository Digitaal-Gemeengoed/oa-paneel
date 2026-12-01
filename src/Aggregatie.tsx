import { useCallback, useEffect, useState } from "react";
import { Paragraph, SecondaryActionButton, StatusBadge, SubtleButton } from "@utrecht/component-library-react";
import type { Adapter, AggregatieOnderdeel, AggregatieVerwijzing, BestandInMap, Informatieobject, MapVanBestand } from "@digitaalgemeengoed/oa-contract";
import type { ObjectMetStaat, Verbinding } from "@digitaalgemeengoed/oa-kern";

/**
 * Aggregaties in het paneel (OA-ontwerp aggregaties): een map, dossier of
 * zaak, en een stuk dat erin zit. De relatie is expliciet: dat een bestand in
 * een geregistreerde map staat, maakt het nog geen onderdeel; het paneel
 * stelt het voor en de medewerker bevestigt.
 */

export const NIVEAUNAAM: Record<string, string> = { map: "map", dossier: "dossier", zaak: "zaak" };

export function naamVan(a: AggregatieVerwijzing): string {
  return a.titel ? `${NIVEAUNAAM[a.niveau] ?? a.niveau} ${a.titel}` : `de ${NIVEAUNAAM[a.niveau] ?? a.niveau}`;
}

type Melding = (m: { soort: "ok" | "info" | "error" | "warning"; tekst: string }) => void;

/**
 * Bij een stuk (Overzicht): bij welke aggregatie het hoort, met losmaken; en
 * staat het in een geregistreerde map waar het niet bij hoort, het voorstel
 * om het erbij te voegen.
 */
export function HoortBij({
  object,
  adapter,
  verbinding,
  zetObject,
  melding,
  fout,
  uit,
}: {
  object: ObjectMetStaat;
  adapter: Adapter;
  verbinding: Verbinding;
  zetObject: (o: ObjectMetStaat) => void;
  melding: Melding;
  fout: (e: unknown) => void;
  uit: boolean;
}) {
  const [map, setMap] = useState<MapVanBestand | null>(null);
  const [bezig, setBezig] = useState(false);
  const [nee, setNee] = useState(false);
  useEffect(() => {
    let weg = false;
    adapter.mapVanBestand?.().then((m) => weg || setMap(m), () => undefined);
    return () => {
      weg = true;
    };
  }, [adapter, object.identificatie]);
  const bij = object.onderdeelVan?.[0] ?? null;
  const doe = async (aggregatie: string | null) => {
    setBezig(true);
    try {
      const o = await verbinding.zetOnderdeelVan(object.identificatie, aggregatie, object.volgnummer);
      zetObject(o);
      const n = o.onderdeelVan?.[0];
      melding(
        n
          ? { soort: "ok", tekst: `Het stuk hoort nu bij ${naamVan(n)}.${o.geerfd?.classificatie ? " Het volgt de classificatie en bewaartermijn daarvan." : ""}` }
          : { soort: "info", tekst: "Het stuk hoort niet meer bij een map, dossier of zaak. Classificeer het zo nodig zelf." },
      );
    } catch (e) {
      fout(e);
    } finally {
      setBezig(false);
    }
  };
  if (object.aard === "persoonlijk" || object.vernietigd) return null;
  const anders = map && map.identificatie !== bij?.identificatie ? map : null;
  return (
    <>
      {bij && (
        <div className="oa-hoort-bij">
          <Paragraph small>
            Hoort bij <b>{naamVan(bij)}</b>
            {object.onderdeelVan!.length > 1 && <span className="oa-klein"> (in {object.onderdeelVan!.slice(1).map(naamVan).join(", in ")})</span>}.
            {object.geerfd?.classificatie && !object.afwijking && " Classificatie en bewaartermijn komen daarvandaan."}
            {object.afwijking && " Het stuk wijkt af van de classificatie daarvan."}
          </Paragraph>
          <SubtleButton onClick={() => void doe(null)} disabled={uit || bezig}>
            Losmaken
          </SubtleButton>
        </div>
      )}
      {anders && !nee && (
        <div className="oa-kader oa-kader-rustig" role="note">
          <Paragraph small>
            Dit bestand staat in de geregistreerde map <b>{anders.naam}</b>
            {bij ? `, maar hoort bij ${naamVan(bij)}` : ""}. Hoort het stuk bij die map?
          </Paragraph>
          <div className="oa-rij">
            <SecondaryActionButton onClick={() => void doe(anders.identificatie)} disabled={uit || bezig} busy={bezig}>
              {bij ? "Verplaatsen naar deze map" : "Ja, erbij voegen"}
            </SecondaryActionButton>
            <SubtleButton onClick={() => setNee(true)}>Nee</SubtleButton>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Bij een map, dossier of zaak (Overzicht): wat erin zit, in drie groepen. Wat
 * in de map staat en erbij hoort; wat in de map staat maar er niet bij hoort
 * (met erbij voegen); en wat erbij hoort maar ergens anders staat.
 */
export function AggregatieInhoud({
  object,
  adapter,
  verbinding,
  melding,
  fout,
  uit,
  naWijziging,
}: {
  object: ObjectMetStaat;
  adapter: Adapter;
  verbinding: Verbinding;
  melding: Melding;
  fout: (e: unknown) => void;
  uit: boolean;
  naWijziging: () => void;
}) {
  const [onder, setOnder] = useState<AggregatieOnderdeel[] | null>(null);
  const [bestanden, setBestanden] = useState<BestandInMap[] | null>(null);
  const [bezig, setBezig] = useState<string | null>(null);
  const laad = useCallback(async () => {
    try {
      const [o, b] = await Promise.all([verbinding.onderdelen(object.identificatie), adapter.mapInhoud ? adapter.mapInhoud() : Promise.resolve([])]);
      setOnder(o);
      setBestanden(b);
    } catch (e) {
      fout(e);
    }
  }, [verbinding, adapter, object.identificatie, fout]);
  useEffect(() => {
    void laad();
  }, [laad]);
  if (!onder || !bestanden) return <Paragraph small>De inhoud wordt geladen…</Paragraph>;
  const ids = new Set(onder.map((x) => x.identificatie));
  const inMap = new Map(bestanden.filter((b) => b.identificatie).map((b) => [b.identificatie!, b]));
  const hier = onder.filter((x) => inMap.has(x.identificatie));
  const elders = onder.filter((x) => !inMap.has(x.identificatie));
  const losGeregistreerd = bestanden.filter((b) => b.identificatie && !ids.has(b.identificatie) && b.identificatie !== object.identificatie);
  const nieuw = bestanden.filter((b) => !b.identificatie && !b.map);

  const voegToe = async (lijst: BestandInMap[]) => {
    setBezig(lijst.length > 1 ? "alles" : lijst[0]!.identificatie!);
    let gelukt = 0;
    const mis: string[] = [];
    for (const b of lijst) {
      try {
        await verbinding.zetOnderdeelVan(b.identificatie!, object.identificatie);
        gelukt++;
      } catch (e) {
        mis.push(`${b.naam}: ${(e as Error).message}`);
      }
    }
    setBezig(null);
    melding(mis.length ? { soort: "warning", tekst: `${gelukt} toegevoegd. Niet gelukt: ${mis.join("; ")}` } : { soort: "ok", tekst: `${gelukt === 1 ? "Het stuk hoort" : `${gelukt} stukken horen`} nu bij deze ${NIVEAUNAAM[object.aggregatie!]}.` });
    await laad();
    naWijziging();
  };

  const regel = (x: AggregatieOnderdeel) => (
    <li key={x.identificatie}>
      {x.titel ?? <code className="oa-id">{x.identificatie.slice(0, 8)}</code>}
      <span className="oa-klein">
        {" "}
        · {x.aggregatie ? NIVEAUNAAM[x.aggregatie] : x.formaat ?? x.objecttype}
        {x.afwijking ? " · wijkt af" : ""}
        {x.vernietigd ? " · vernietigd" : ""}
      </span>
    </li>
  );
  return (
    <section className="oa-sectie" aria-labelledby="oa-inhoud">
      <h3 className="utrecht-heading-3" id="oa-inhoud">
        Inhoud ({onder.length})
      </h3>
      {hier.length > 0 && (
        <>
          <Paragraph small>In deze map en erbij:</Paragraph>
          <ul className="oa-onderdelen">{hier.map(regel)}</ul>
        </>
      )}
      {losGeregistreerd.length > 0 && (
        <div className="oa-kader oa-kader-rustig">
          <Paragraph small>In deze map, in het platform, maar niet bij deze {NIVEAUNAAM[object.aggregatie!]}:</Paragraph>
          <ul className="oa-onderdelen">
            {losGeregistreerd.map((b) => (
              <li key={b.identificatie}>
                {b.naam}{" "}
                <SubtleButton onClick={() => void voegToe([b])} disabled={uit || bezig !== null}>
                  Erbij voegen
                </SubtleButton>
              </li>
            ))}
          </ul>
          {losGeregistreerd.length > 1 && (
            <SecondaryActionButton onClick={() => void voegToe(losGeregistreerd)} disabled={uit || bezig !== null} busy={bezig === "alles"}>
              Alle {losGeregistreerd.length} erbij voegen
            </SecondaryActionButton>
          )}
        </div>
      )}
      {nieuw.length > 0 && (
        <Paragraph small>
          {nieuw.length === 1 ? "Eén bestand" : `${nieuw.length} bestanden`} in deze map {nieuw.length === 1 ? "staat" : "staan"} nog niet in het platform. Leg ze vast met <b>Naar het platform</b> bij{" "}
          <b>Objecten</b>; dan kun je ze meteen hierbij voegen.
        </Paragraph>
      )}
      {elders.length > 0 && (
        <>
          <Paragraph small>Hoort erbij, maar staat niet in deze map (elders, of alleen in het platform):</Paragraph>
          <ul className="oa-onderdelen">{elders.map(regel)}</ul>
        </>
      )}
      {!onder.length && !losGeregistreerd.length && !nieuw.length && <Paragraph small>Er hoort nog niets bij.</Paragraph>}
    </section>
  );
}

/**
 * Classificeren bij een stuk in een aggregatie met een classificatie: het
 * stuk volgt die; afwijken kan met een reden. Geeft de reden terug zodra die
 * lang genoeg is (dan toont het paneel het gewone formulier), of null.
 */
export function GeerfdeClassificatie({
  object,
  verbinding,
  zetObject,
  melding,
  fout,
  uit,
  reden,
  setReden,
}: {
  object: Informatieobject;
  verbinding: Verbinding;
  zetObject: (o: ObjectMetStaat) => void;
  melding: Melding;
  fout: (e: unknown) => void;
  uit: boolean;
  reden: string | null;
  setReden: (r: string | null) => void;
}) {
  const [bezig, setBezig] = useState(false);
  const van = object.geerfd?.classificatie;
  if (object.afwijking) {
    return (
      <div className="oa-kader oa-kader-rustig" role="note">
        <Paragraph small>
          Dit stuk wijkt af van de classificatie van {object.onderdeelVan?.[0] ? naamVan(object.onderdeelVan[0]) : "de aggregatie"}: <q>{object.afwijking.reden}</q>
          <span className="oa-klein"> ({object.afwijking.door}, {new Date(object.afwijking.op).toLocaleDateString("nl-NL")})</span>
        </Paragraph>
        <SubtleButton
          disabled={uit || bezig}
          onClick={async () => {
            setBezig(true);
            try {
              const o = await verbinding.volgClassificatie(object.identificatie);
              zetObject(o);
              melding({ soort: "ok", tekst: `Het stuk volgt weer de classificatie van ${o.geerfd?.classificatie ? naamVan(o.geerfd.classificatie) : "de aggregatie"}.` });
            } catch (e) {
              fout(e);
            } finally {
              setBezig(false);
            }
          }}
        >
          Weer de classificatie daarvan volgen
        </SubtleButton>
      </div>
    );
  }
  if (!van) return null;
  return (
    <div className="oa-kader oa-kader-rustig" role="note">
      <Paragraph small>
        Dit stuk volgt de classificatie en bewaartermijn van <b>{naamVan(van)}</b>. Sluit die, of verandert de klasse, dan volgt het stuk mee.
      </Paragraph>
      {reden === null ? (
        <SubtleButton onClick={() => setReden("")} disabled={uit}>
          Afwijken…
        </SubtleButton>
      ) : (
        <label className="oa-klein oa-blok">
          Waarom wijkt dit stuk af? (minstens 10 tekens; komt in het logboek)
          <textarea rows={2} value={reden} onChange={(e) => setReden(e.target.value)} />
        </label>
      )}
    </div>
  );
}
