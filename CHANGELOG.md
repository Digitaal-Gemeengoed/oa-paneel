# Wijzigingen

## 0.30.0 — 2026-12-17

- Samen bewerken, module Samenwerken: **kaart van het document** met een lijn per alinea (koppen met hun tekst) en een streepje met een ballon met initialen waar de anderen werken; klikken gaat erheen (`gaNaar(blok, kolom)`). Bij elke deelnemer ook bij welke alinea hij werkt.
- **Opmaakprofielen**: een banner als een ander profielen wijzigde, en na zijn volgende versie *Opmaakprofielen overnemen* (`neemStijlenOver`); kan de editor dat niet, dan de raad om het document opnieuw te openen.
- Na *Versie vastleggen* hoort de samenwerkmodule het (`versieVastgelegd`); voor het overnemen geeft het paneel het bestand van een versie (`haalVersie` bij `koppel`).

## 0.29.0 — 2026-12-17

- Samen bewerken (RTC 0.1, W3): nieuwe optie `samenwerken` (`SamenwerkenBron`). De werkomgeving geeft de samenwerkmodule (oa-adapters, `Samenwerken`); het paneel kent alleen haar toestand en acties, niets van Yjs.
  - **Deelnemersbalk** bovenin, in elke module: rondjes met initialen in de eigen kleur (gedimd na 30 seconden), *alleen lezen* en *exclusief*, de status van de verbinding; klikken opent de module. Daaronder banners (`aria-live`): de uitnodiging (*… heeft dit document ook open. Samen bewerken?*), een toegangsvraag voor de gastheer (toelaten, alleen lezen, weigeren, iedereen toelaten), een nieuwe versie, een geweigerde wijziging, verbinding weg.
  - **Module Samenwerken** (`samw`): starten (open of exclusief), deelnemers met editor en *Ga naar*, de werkwijze (exclusief maken, iedereen toelaten, gastheer overdragen, toegang vragen), vergrendelde alinea's en *Sessie verlaten*. Alleen te zien als de werkomgeving `samenwerken` geeft.
  - Het paneel vraagt het kaartje bij de integratielaag (`POST /api/lees/samenwerken/kaartje`) zodra het stuk in het register staat.

## 0.28.0 — 2026-12-02

- Nieuwe module *Zoeken* (OA-ontwerp woo, fase 3), zoals de zoekpagina in de demo.
  - Om te bewerken of voor een Woo-verzoek; in het register, op de eigen schijven of in Nextcloud (`schijven` van de werkomgeving), en in de centrale zoekindex.
  - De zoektaal, verfijnen met aantallen, sorteren, en voorstellen uit het onderwerp.
  - Per resultaat: toevoegen aan het dossier, of de stand; toch opnemen bij bezwaar; uit het dossier halen.
  - Alle resultaten toevoegen, de zoekslag vastleggen, en het tabblad Inventaris.
  - *Van jou verwacht*: toestemming als eigenaar.

## 0.27.0 — 2026-12-02

- Workflow, bij een Woo-verzoek: het blok *Stukken*. Daarin metadata van alle stukken in één keer aanvullen, alles lakken als concept, en per stuk de passages met lakken en grond, iets toevoegen wat de herkenning miste, de beoordeling, het voorbeeld (of de opgeslagen gelakte versie) en bevestigen (vier ogen). Ook de inventarislijst bekijken, als CSV, of in het dossier vastleggen.

## 0.26.0 — 2026-12-02

- Module *Workflow* is gebouwd (was *volgt*). Bovenaan *Van jou verwacht*: je open taken, ook die van je werkgroepen, met oppakken, afronden en weigeren. Bij een Woo-dossier of een stuk erin: de behandeling starten, de termijn met de stand, de stappen, verdagen, opschorten en hervatten, besluit, afronden, taken toewijzen (aan jezelf, een medewerker of een werkgroep; dossier of één stuk) en het logboek. Bij een los stuk: de taken van dat stuk.

## 0.25.1 — 2026-12-02

- Classificeren: zolang er geen klasse gekozen is, zegt het paneel welke attributen er na de keuze komen (bijvoorbeeld Persoonsgegevens, Juridische bewaarplicht). Ze stonden er pas na het kiezen, en waren daardoor niet te vinden.

## 0.25.0 — 2026-12-01

- **Module Objecten (`obj`)**, waarvan de werkomgeving de inhoud geeft: `objecten.teken(plek)` als de module opengaat, `objecten.teller(zet)` voor het getal op de knop. Alleen te zien als de werkomgeving erom vraagt (`modules`); niet bij de standaardmodules en niet in de werkbalken van de editors (`ModuleInfo.vanHost`). In de verkenner neemt zij de plaats in van Onderdelen: de gekozen bestanden en mappen.
- `bijModule`: de werkomgeving hoort welke module open is (de verkenner houdt die open bij een nieuwe selectie).
- `plaatsPaneel` neemt alle opties van `PaneelProps` over.
- Bij een map: de verwijzing naar *Naar het platform* zegt nu *bij Objecten* (en de spatie ervoor ontbrak).

## 0.24.5 — 2026-12-01

- Knoppen tonen een handje als je erover beweegt (en een verbodsteken als ze uit staan), ook in WebKitGTK (verkenner, LibreOffice), waar de knoppen van Utrecht dat niet zelf doen. Gemeld bij de knop Vernietigen.

## 0.24.4 — 2026-12-01

- **Mappen, dossiers en zaken.** Is de werkomgeving een map (`isMap`), dan kies je bij Metadateren Map, Dossier of Zaak. Overzicht toont de aggregatie met klasse en bewaartermijn, en de inhoud in drie groepen, met *Erbij voegen*.
- Bij een stuk in een aggregatie: *Hoort bij …* met *Losmaken*; het voorstel om een bestand bij de geregistreerde map te voegen; bij Metadateren de minimale vertrouwelijkheid en de voorstellen uit het dossier; bij Classificeren *volgt de classificatie van …* met *Afwijken…* (met reden) en *Weer volgen*. Een geërfde legal hold staat er met herkomst. Ontwerp: `oa-uitrol/docs/ontwerp/aggregaties.md`.
- oa-contract 0.16.2, oa-kern 0.16.3.

## 0.24.3 — 2026-12-01

- **Vernietigen.** Overzicht: *Vernietigen…* voor een persoonlijk stuk (met bevestiging door het woord *vernietigen* te typen) en, voor informatiebeheer, *Legal hold* bij een zakelijk stuk (met reden). Versies: per versie *Vernietigen* (alleen persoonlijk, niet de laatste, geen legal hold).
- Een vernietigd of overgebracht stuk toont het merkteken met datum en wijze; heeft de werkomgeving `verwijderKopie`, dan staat er *Deze kopie verwijderen…*. Een vernietigde versie is niet meer te openen. Ontwerp: `oa-uitrol/docs/ontwerp/vernietigen.md`.
- oa-contract 0.16.1, oa-kern 0.16.2.

## 0.24.2 — 2026-12-01

- `plaatsPaneel(..., { modules })`: een werkomgeving kan kiezen welke modules het paneel toont, in die volgorde. Niet genoemde modules staan niet in de navigatie, de sneltoetsen en de hulp, en hun aandachtspunten verschijnen niet bij Overzicht. Zonder `modules` blijft alles zoals het was. Gebruikt door de verkenner (Overzicht, Metadateren, Classificeren, Hulp).

## 0.24.1 — 2026-11-26

- Anonimiseren in het document: na **Bevestigen** ziet ook de maker van het stuk alleen de originelen binnen zijn eigen niveau (PPL); de herkende waarden daarboven gaan uit het paneel.
- oa-kern 0.16.1.

## 0.24.0 — 2026-11-25

- Anonimiseren in het document: na **Bevestigen** blijft de lijst met gegevens in beeld (status "geanonimiseerd").
- Een al geanonimiseerd document wordt bij het openen van de assistent herkend; de lijst wordt uit het register opgehaald.
- **Originelen tonen**: de originele waarden van alle gegevens binnen het eigen niveau (PPL) in de lijst, met **Originelen verbergen**. Het inzien wordt vastgelegd in de geschiedenis van het stuk.
- **Ook in de tekst tonen** (LibreOffice Writer): de originelen tijdelijk op de plaats van de plaatshouders, onderstippeld. Het document staat dan op alleen-lezen; opslaan, exporteren, afdrukken en mailen zijn uitgeschakeld en de overige handelingen in het paneel staan stil. **Plaatshouders terug in de tekst** maakt dit ongedaan; ook bij het verlaten van het tabblad of het sluiten van de assistent.
- oa-contract 0.16.0, oa-kern 0.16.0.

## 0.23.0 — 2026-11-23

- Metadateren: grond, duur en einddatum van een beperking verschijnen alleen bij "beperkt openbaar"; duur en einddatum vult de assistent in.
- Het paneel geeft de werkomgeving door aan de verbinding (Archiefregeling 2026, art. 2.8).
- oa-contract 0.15.0, oa-kern 0.15.0.

## 0.22.0 — 2026-11-23

- De kop toont de naam van de gemeente ("Gemeente Haarlem") in plaats van de code. Anonimiseren in het document gebruikt die naam als auteur.
- oa-contract 0.14.0, oa-kern 0.14.0.

## 0.21.0 — 2026-11-20

- **Documenteigenschappen.** Metadateren leest de documenteigenschappen en de ingelogde medewerker voor de voorstellen, en wijst onder het titelveld op meer dan één regel Titel. De toegankelijkheidstoets herstelt de documenttitel in de eigenschappen. Anonimiseren in het document neemt de eigenschappen mee, met de organisatie als auteur.
- oa-contract 0.13.0, oa-kern 0.13.0.

## 0.20.0 — 2026-11-20

- **Huisstijl van de inrichting.** Zolang het paneel niet weet bij welke gemeente je hoort (vóór het inloggen, of als de verbinding wegvalt), gebruikt het de huisstijl van de inrichting (`OA_HUISSTIJL` in oa-uitrol) in plaats van altijd het voorbeeldthema. Het vraagt die op bij `/api/huisstijl` van de integratielaag; zit de huisstijl niet in het paneel (alleen voorbeeld en Haarlem zitten erin), dan laadt het de CSS erbij. Na het inloggen gaat het thema van de gemeente voor.

## 0.19.1 — 2026-11-20

- Metadateren: de keuze **Zakelijk / Persoonlijk** staat weer naast elkaar als schakelaar, zoals in het voorbeeld in het beheerportaal. De keuzelijst voor originele versies bij Anonimiseren gebruikte dezelfde klassenaam (`oa-keuze`) en zette de knoppen onder elkaar; die heet nu `oa-keuze-lijst`.

## 0.19.0 — 2026-11-20

**Het classificatiemodel en de status van het stuk.**
- Metadateren: kies je een andere status, dan staat bij het statusveld wat die vraagt (eerst classificeren, een attribuut dat dan verplicht is), of de hele zaak of het dossier meegaat en of bij die status een andere klasse past. Na het vastleggen noemt de melding hoeveel andere stukken de status ook kregen.
- Classificeren: een attribuut dat vanaf een status verplicht is, zegt dat in de hulptekst en is verplicht zodra het stuk die status heeft.
- Classificeren: klassen die het model bij een status voorstelt (zoals Afgebroken bij "geannuleerd"), binnen het procestype van het stuk. Heeft het stuk die status, dan bovenaan; anders ingeklapt onder "Als het stuk geannuleerd wordt".

## 0.18.0 — 2026-11-19

**Een vastgelegde classificatie met het model van toen.**
- Is een stuk geclassificeerd met een oudere versie van het classificatiemodel, dan toont Classificeren het met die versie: dezelfde attributen, keuzes en klassen als toen, alleen te lezen. Een melding noemt beide versies.
- "Opnieuw classificeren met versie N" opent het formulier met het model van nu. Vastleggen kan dan ook zonder iets te wijzigen; attributen die het nieuwe model niet meer heeft, vervallen.
- De kop noemt de naam van de versie waarmee het stuk is vastgelegd.
- Is de oude versie niet te lezen, dan toont het paneel het model van nu, zoals voorheen.

## 0.17.0 — 2026-11-19

**Standaardattributen in Classificeren.**
- Persoonsgegevens: de assistent zoekt ze in het stuk (dezelfde herkenning als bij Anonimiseren) en stelt de gekoppelde keuze voor, met wat hij vond ("1 naam, 1 BSN, 1 adres"). De medewerker neemt het over of kiest zelf; bijzondere en strafrechtelijke gegevens herkent de assistent niet.
- De openbaarheidsbeperking verschijnt alleen bij een klasse met blijvend bewaren.

## 0.16.0 — 2026-11-19

**Ondersteunend in twee stappen.** Onder "Geen onderdeel van een proces?" ziet de medewerker eerst de toetsvragen van de gemeente en vinkt aan dat geen ervan geldt; pas dan verschijnen de categorieën (O1 tot en met O5, elk met voorbeelden en termijn). Hoort het stuk bij een zaak, dan wijst het paneel op toetsvraag 4. Vink je het weer uit, dan vervalt de keuze. Zonder toetsvragen of categorieën werkt het als voorheen.

## 0.15.0 — 2026-11-19

Classificeren:

- **Hoort bij zaak …**: heeft het stuk een zaaknummer (of een dossier), dan staat bovenaan hoe de andere stukken daarin zijn geclassificeerd, met aantallen. Eén klik neemt de klasse over, en ook de einddatum van het procesobject. Is dit het eerste stuk in de zaak, dan zegt het paneel dat de keuze het voorstel wordt voor de volgende.
- **Geen onderdeel van een proces?** Staat het in het classificatiemodel aan, dan kan de medewerker een stuk als *ondersteunend, zonder archiefwaarde* classificeren, met de omschrijving, termijn en grondslag van de gemeente.
- Zoeken en de voorstellen van de assistent gebruiken de eigen zoektermen van de gemeente.
- Hangt af van oa-kern 0.11.0 en oa-contract 0.9.0.

## 0.14.0 — 2026-11-19

- **Classificeren: kiezen in stappen.** Onder de voorstellen van de assistent staat *Zelf kiezen*: eerst een zoekbalk, daaronder de selectielijst in stappen zoals hij is ingedeeld. Eerst het procestype (met het aantal klassen), dan het resultaat; heeft dat uitwerkingen, dan daarna de uitwerking, of het resultaat *in het algemeen* als geen uitwerking past. Een kruimelpad bovenaan om terug te gaan.
- Zoeken toont bij elke klasse het procestype; na kiezen uit de zoekresultaten tonen de stappen waar de klasse staat. Het paneel opent de stappen bij de klasse die al is vastgelegd.
- Hangt af van oa-kern 0.10.0.

## 0.13.0 — 2026-11-18

- **Toegankelijkheid: Alles herstellen.** Bij twee of meer herstelbare bevindingen staat er een knop *Alles herstellen (n)*. Hij neemt alle voorstellen over, en de antwoorden die al zijn ingevuld; een afbeelding zonder alternatieve tekst slaat hij over. Daarna beoordeelt het paneel opnieuw (hoogstens drie rondes, voor bevindingen die binnen een andere lagen) en zegt hoeveel er hersteld is en hoeveel er over zijn.
- Hangt af van oa-kern 0.9.0.

## 0.12.0 — 2026-11-10

- **Classificeren** is er: voorstellen van de assistent, zoeken in de selectielijst, eigen attributen, de einddatum van het procesobject als de termijn daarop ingaat, en vooraf wat de keuze betekent voor het bewaren. Klein bovenaan: naam en versie van het classificatiemodel.
- **Overzicht**: klasse, *Bewaren tot …* en of het stuk vergrendeld is.
- **Vergrendeld**: geen knop *Versie vastleggen* meer, wel *Wijzigingsvoorstel indienen* (met reden), en de voorstellen bij het stuk. De metadata staat dicht, behalve voor een vrijgever.
- **Vrijgever**: onder Overzicht *Te beoordelen*: alle open voorstellen van de gemeente, met wat er verandert (per alinea, weg en erbij), goedkeuren of afwijzen met een toelichting.
- **Laden**: zolang de server en het document nog niet klaar zijn, een laadscherm met voortgangsbalk (stap 2 van 2, met hoeveel vragen al beantwoord zijn) in plaats van een half overzicht.

## 0.11.0 — 2026-11-10

- Bovenaan Metadateren staan, klein, de naam en de versie van het metadatamodel van dit stuk. Is het stuk vastgelegd met een ouder model, dan staat erbij welke versie nu geldt.
- Overzicht: de volledige identificatie, de status (als het model die heeft) en het metadatamodel met versie.

## 0.10.0 — 2026-11-09

*Laat staan* vraagt waarom: **Geen persoonsgegeven**, **Mag openbaar** (bijvoorbeeld een functionaris) of **Verkeerde soort**, of *Zonder reden*. De reden telt mee in de kwaliteit in het beheerportaal (alleen tellingen).

## 0.9.0 — 2026-11-09

Het paneel Metadateren volgt het metadatamodel van de gemeente (beheerportaal, pagina Metadatamodel): de velden, labels, hulpteksten, waardelijsten en volgorde. Datum- en getalvelden. Een stuk dat al is vastgelegd, toont de velden van het model waarmee het is vastgelegd.

## 0.8.4 — 2026-11-09

**Grondslag begrijpelijk en aan te passen.** Bij elk persoonsgegeven stond alleen "AVG artikel 6". Nu:

- De grondslag in gewone taal ("AVG art. 9 · bijzondere persoonsgegevens") met een korte uitleg wat eronder valt en wat de AVG ervan zegt.
- Een keuzelijst om de grondslag te wijzigen, zolang het een voorvertoning is (of het gegeven blijft staan). Je moet het origineel kunnen lezen. De plaatshouder krijgt de kleur van het nieuwe niveau.
- Afwijkend van de standaard voor die soort? Dat staat erbij; lager dan gebruikelijk met een waarschuwing (meer mensen kunnen het origineel dan lezen).
- Na bevestigen ligt de grondslag vast; de kaart zegt hoe je hem toch wijzigt (De-anonimiseer en opnieuw).
- Bij Anonimiseer selectie kies je de grondslag meteen.
- Ook bij anonimiseren bij de bron staat de omschrijving naast het artikel.

## 0.8.3 — 2026-11-09

Bevindingen uit het bestand zelf staan erbij met "uit het bestand". Ze hebben geen plek in de html: geen knop Toon of Herstellen, wel de uitleg wat te doen.

## 0.8.2 — 2026-11-09

Is de sessie verlopen (of de server bijgewerkt), dan staat bij de melding een knop **Opnieuw inloggen**. Wat in het document staat, blijft staan. Werkomgevingen met een sessiesleutel geven via `opnieuwInloggen` hun eigen manier van inloggen mee (Word: het aanmeldvenster).

## 0.8.1 — 2026-11-09

- "Tekst anonimiseren…" voor werkomgevingen die de selectie niet doorgeven (Collabora): typ de tekst zoals die in het document staat. De tekst van een selectie is ook aan te passen.

## 0.8.0 — 2026-11-09

**Anonimiseren in het document**, zoals de MIRA-demo, in werkomgevingen die het kunnen (nu de demo; Word en LibreOffice volgen):

- De plaatshouders staan in het document zelf, gekleurd per niveau en gestippeld zolang het een voorvertoning is. Klik je erop, dan opent het paneel de kaart.
- Per gegeven een kaart: plaatshouder, PPL, AVG-artikel, algoritme, sleutel en het origineel (als je niveau het toelaat). Laat staan (alle plekken of alleen hier), toch anonimiseren, de-anonimiseren.
- Anonimiseer selectie: knop in het paneel, in de werkbalk en (in de demo) in het rechtermuismenu. De soort wordt geraden.
- Bevestigen legt een nieuwe versie vast; het origineel blijft bewaard.
- Overzicht toont de versies (geanonimiseerd uit, teruggezet uit, bevat persoonsgegevens, alleen informatiebeheer) en kan een versie terugzetten.
- Beheer: sleutel van een categorie vernietigen, met de keuze de originelen te beperken tot informatiebeheer.

Waar de werkomgeving het nog niet kan, werkt anonimiseren zoals in 0.7.0 (voorbeeld in het paneel).

## 0.7.0 — 2026-11-09

Module Anonimiseren werkt nu bij de bron, zoals de MIRA-demo:

- Alle soorten, met hun AVG-artikel (6, 9 of 10). In Resultaat staan de plaatshouders zoals het register ze geeft (`[PERSOON 1]`).
- "Selectie uit het document toevoegen": selecteer tekst in het document zelf en voeg die toe, ook als het voorbeeld die tekst niet toont (bijvoorbeeld een kop- of voettekst).
- "Bevestigen: versleutelen en vervangen" registreert, vervangt in het document en legt een nieuwe versie vast.
- Het register van het stuk: plaatshouder, soort, versleuteling en sleutel. "Toon origineel" als je niveau (PPL) hoog genoeg is; inzien komt in de geschiedenis.
- Beheerders kunnen de sleutel van een categorie vernietigen.
- Je eigen niveau staat bovenaan.

## 0.6.0 — 2026-11-09

Module **Anonimiseren**: persoonsgegevens zoeken, een voorbeeld met de treffers gemarkeerd, per soort aan of uit (standaard: namen, adressen, BSN, IBAN, telefoon, e-mail, kenteken, zaaknummer), een treffer terugzetten met een klik, gemiste gegevens toevoegen door tekst te selecteren (desgewenst overal waar die tekst staat), schakelen tussen controleren en resultaat, en bevestigen: dan legt het platform de geanonimiseerde weergave vast bij de laatste versie. Het document zelf verandert niet. Overzicht laat zien of de versie is geanonimiseerd.

## 0.5.0 — 2026-11-09

Het paneel heeft **modules**, zoals de demo (MIRA): Overzicht, Onderdelen, Metadateren, Toegankelijkheid, Anonimiseren, Classificeren, Waarmerken, Workflow en Help, met knoppen aan de zijkant (`knoppen: "rechts"`, standaard) of bovenaan (`"boven"`, voor de zijbalk van LibreOffice). Wat het prototype nog niet heeft, staat erin met "volgt". Tellers op de knoppen; pijltoetsen in de rij.

- Opdrachten van buiten: `stuurOpdracht("meta" | … | "beoordelen")` of de DOM-gebeurtenis `oa-assistent` op `window`; optie `module` om met een module te openen. `MODULES` en `icoonSvg` voor werkbalken buiten het paneel.
- **Zakelijk of persoonlijk** in Metadateren: verplicht voordat je vastlegt, met "Voorstel: zakelijk". Persoonlijk: geen metadatavelden, "Persoonlijk vastleggen". Een persoonlijk stuk kan later zakelijk worden.
- Overzicht: soort, aandachtspunten met een link naar de module, en een melding als het stuk afwijkt van de laatste versie, met "Als nieuw stuk vastleggen" voor een kopie.
- Het paneel vult de plek die de werkomgeving geeft en scrolt zelf.

## 0.4.1 — 2026-11-08

Na een herstelling worden de antwoorden in de vraagvelden leeggemaakt: de bevindingen zijn dan opnieuw genummerd en een oud antwoord kwam bij een andere bevinding terecht.

## 0.4.0 — 2026-11-08

"Dit stuk" toont wat er van de versie is bewaard: formaat, grootte en weergaven.

## 0.3.0 — 2026-11-08

Optie `sessie`: de sessie als Authorization-kop, voor werkomgevingen waar het cookie niet aankomt (de Word-invoegtoepassing in Word voor het web).

## 0.2.0 — 2026-11-07

Het paneel toont of de inhoud versleuteld of onleesbaar gemaakt is; vastleggen van nieuwe versies is dan uit.

## 0.1.0 — 2026-11-07

Fase 1 van het werkende prototype: contract, minimaal platform, integratielaag met twee ingangen, assistentkern, paneel en een demo-werkomgeving met de modules metadateren en toegankelijkheid.
