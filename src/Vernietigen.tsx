import { useState } from "react";
import { Paragraph, SecondaryActionButton, StatusBadge, SubtleButton } from "@utrecht/component-library-react";
import type { Adapter, Informatieobject } from "@digitaalgemeengoed/oa-contract";

/**
 * Een stuk dat in het platform is vernietigd of overgebracht. Wat de
 * medewerker nog voor zich heeft (een document in de editor, een bestand in
 * de verkenner) is een kopie die er niet meer hoort te zijn; in de verkenner
 * kan de assistent haar verwijderen.
 */
export function VernietigdBlok({ object, adapter, naVerwijderen }: { object: Informatieobject; adapter: Adapter; naVerwijderen?: () => void }) {
  const v = object.vernietigd!;
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [vraag, setVraag] = useState(false);
  const op = new Date(v.op).toLocaleDateString("nl-NL");
  return (
    <div className="oa-kader oa-kader-gevaar" role="status">
      <StatusBadge status="danger">{v.soort === "overbrenging" ? "overgebracht" : "vernietigd"}</StatusBadge>
      <Paragraph small>
        {v.soort === "persoonlijk" && <>Je hebt dit persoonlijke stuk op {op} vernietigd.</>}
        {v.soort === "vernietiging" && <>Dit stuk is op {op} vernietigd volgens een vernietigingslijst van informatiebeheer (de bewaartermijn was verstreken).</>}
        {v.soort === "overbrenging" && (
          <>
            Dit stuk is op {op} overgebracht naar {v.archiefdienst ?? "de archiefdienst"}
            {v.kenmerk ? ` (kenmerk ${v.kenmerk})` : ""}. Het exemplaar daar is het authentieke; in het platform is alleen de identificatie over.
          </>
        )}{" "}
        Van het stuk is in het platform alleen de identificatie <code className="oa-id">{object.identificatie}</code> over.
      </Paragraph>
      <Paragraph small>
        Dit document is een kopie die er niet meer hoort te zijn. Zolang ze bestaat, valt ze bijvoorbeeld onder de Woo. Verwijder haar, en ook kopieën die je elders hebt
        (mail, netwerkschijf).
      </Paragraph>
      {adapter.verwijderKopie && !vraag && (
        <SubtleButton onClick={() => setVraag(true)}>Deze kopie verwijderen…</SubtleButton>
      )}
      {adapter.verwijderKopie && vraag && (
        <div className="oa-rij">
          <SecondaryActionButton
            busy={bezig}
            disabled={bezig}
            onClick={async () => {
              setBezig(true);
              setFout(null);
              try {
                await adapter.verwijderKopie!();
                naVerwijderen?.();
              } catch (e) {
                setFout((e as Error).message);
              } finally {
                setBezig(false);
              }
            }}
          >
            Kopie definitief verwijderen
          </SecondaryActionButton>
          <SubtleButton onClick={() => setVraag(false)}>Annuleer</SubtleButton>
        </div>
      )}
      {fout && <Paragraph small>{fout}</Paragraph>}
    </div>
  );
}

/** Een persoonlijk stuk vernietigen: twee stappen, met uitleg wat er weggaat. */
export function PersoonlijkVernietigen({ vernietig, bezig, uit }: { vernietig: () => Promise<void>; bezig: string | null; uit: boolean }) {
  const [vraag, setVraag] = useState(false);
  const [getypt, setGetypt] = useState("");
  if (!vraag) {
    return (
      <SubtleButton onClick={() => (setVraag(true), setGetypt(""))} disabled={uit || bezig !== null}>
        Persoonlijk stuk vernietigen…
      </SubtleButton>
    );
  }
  return (
    <div className="oa-kader oa-kader-gevaar" role="alertdialog" aria-label="Persoonlijk stuk vernietigen">
      <Paragraph small>
        Alle versies gaan uit de opslag, de sleutel wordt vernietigd (ook back-ups worden onleesbaar) en de details in het logboek worden afgeschermd. Alleen de
        identificatie blijft, met de markering vernietigd. Dit kan niet ongedaan worden gemaakt. Het document hier blijft staan; verwijder het daarna zelf.
      </Paragraph>
      <label className="oa-klein oa-blok">
        Typ <b>vernietigen</b> om te bevestigen
        <input type="text" value={getypt} onChange={(e) => setGetypt(e.target.value)} autoComplete="off" />
      </label>
      <div className="oa-rij">
        <SecondaryActionButton
          onClick={async () => {
            await vernietig();
            setVraag(false);
          }}
          disabled={uit || bezig !== null || getypt.trim().toLowerCase() !== "vernietigen"}
          busy={bezig === "vernietigen"}
        >
          Definitief vernietigen
        </SecondaryActionButton>
        <SubtleButton onClick={() => setVraag(false)}>Annuleer</SubtleButton>
      </div>
    </div>
  );
}

/** Legal hold: zichtbaar voor iedereen; zetten en opheffen alleen voor informatiebeheer, met een reden. */
export function LegalHold({
  object,
  beheerder,
  zet,
  bezig,
  uit,
}: {
  object: Informatieobject;
  beheerder: boolean;
  zet: (aan: boolean, reden: string) => Promise<void>;
  bezig: string | null;
  uit: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reden, setReden] = useState("");
  // Een legal hold van de map, het dossier of de zaak erboven: die hef je daar op, niet hier.
  const van = object.legalHold?.van;
  const aan = !!object.legalHold && !van;
  if (!object.legalHold && !beheerder) return null;
  return (
    <div className="oa-legalhold">
      {object.legalHold && (
        <Paragraph small>
          <StatusBadge status="danger">legal hold</StatusBadge> sinds {new Date(object.legalHold.sinds).toLocaleDateString("nl-NL")}
          {van ? ` (van ${van.niveau}${van.titel ? ` ${van.titel}` : ""})` : ""}: dit mag niet worden vernietigd of onleesbaar gemaakt, ook niet na de bewaartermijn
          {object.aggregatie ? ", en dat geldt ook voor alles erin" : ""}.
        </Paragraph>
      )}
      {beheerder && !open && (
        <SubtleButton onClick={() => (setOpen(true), setReden(""))} disabled={uit || bezig !== null}>
          {aan ? "Legal hold opheffen…" : "Legal hold zetten…"}
        </SubtleButton>
      )}
      {beheerder && open && (
        <div className="oa-kader">
          <label className="oa-klein oa-blok">
            Reden (minstens 10 tekens), bijvoorbeeld het zaaknummer van de procedure
            <textarea rows={2} value={reden} onChange={(e) => setReden(e.target.value)} />
          </label>
          <div className="oa-rij">
            <SecondaryActionButton
              onClick={async () => {
                await zet(!aan, reden.trim());
                setOpen(false);
              }}
              disabled={uit || bezig !== null || reden.trim().length < 10}
              busy={bezig === "legalhold"}
            >
              {aan ? "Opheffen" : "Zetten"}
            </SecondaryActionButton>
            <SubtleButton onClick={() => setOpen(false)}>Annuleer</SubtleButton>
          </div>
        </div>
      )}
    </div>
  );
}
