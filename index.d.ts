import type { Adapter } from "@digitaalgemeengoed/oa-contract";
import type { JSX } from "react";

/** De modules van de assistent, in de volgorde van de demo (MIRA). */
export type ModuleId = "ovz" | "obj" | "ond" | "meta" | "toeg" | "anon" | "clas" | "waar" | "flow" | "samw" | "zoek" | "help";

export interface ModuleInfo {
  id: ModuleId;
  naam: string;
  onder: string;
  /** Gezet als het prototype deze module nog niet heeft: wat er komt. */
  volgt?: string;
  /** De werkomgeving geeft de inhoud (Objecten): alleen als zij erom vraagt, niet in werkbalken. */
  vanHost?: true;
}

/** Een opdracht van een knop in de werkbalk van de werkomgeving. */
export type Opdracht = ModuleId | "beoordelen" | "anon-selectie";

/** Publieke API van het paneel. */
export interface PaneelProps {
  adapter: Adapter;
  /** Basisadres van de integratielaag; leeg = hetzelfde adres als de pagina. */
  basis?: string;
  /** Sessiesleutel als Authorization-kop, voor werkomgevingen waar het cookie niet werkt (Office-invoegtoepassing). */
  sessie?: string;
  /** Opnieuw inloggen na een verlopen sessie. Zonder: met het cookie naar het inloggen; met een sessiesleutel: geen knop. */
  opnieuwInloggen?: () => void;
  /** Knoppen van de modules rechts (standaard, zoals in de demo) of bovenaan (zijbalk van LibreOffice). */
  knoppen?: "rechts" | "boven";
  /** Met welke module het paneel opent (standaard Overzicht); "beoordelen" opent Toegankelijkheid en beoordeelt meteen. */
  module?: Opdracht;
  /** Alleen deze modules tonen (bijvoorbeeld in de verkenner); zonder: alle behalve Objecten. */
  modules?: ModuleId[];
  /**
   * De module Objecten: de werkomgeving tekent de inhoud zelf (in de verkenner: de gekozen
   * bestanden en mappen). `teken` krijgt de plek als de module opengaat en geeft terug wat er
   * bij het sluiten moet gebeuren; `teller` krijgt een functie voor het getal op de knop.
   */
  objecten?: { teken: (plek: HTMLElement) => () => void; teller?: (zet: (n?: number) => void) => () => void };
  /** Als de gebruiker een andere module kiest. */
  bijModule?: (m: ModuleId) => void;
  /** Zoeken op de eigen schijven of in de samenwerkomgeving (verkenner, Nextcloud); zonder: alleen het register. */
  schijven?: Schijven;
  /**
   * Samen bewerken (RTC 0.1): de samenwerkmodule van de werkomgeving (oa-adapters: Samenwerken).
   * Zonder: geen deelnemersbalk en geen module Samenwerken.
   */
  samenwerken?: SamenwerkenBron;
}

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
  /** De plek in de tekst van dat blok (al omgerekend naar dit document). */
  kolom: number | null;
  zelf: boolean;
  /** Langer dan 30 seconden niets gedaan. */
  gedimd: boolean;
}

export interface SwBanner {
  id: number;
  soort: "uitnodiging" | "versie" | "geweigerd" | "verbinding" | "toegang" | "stijlen" | "info";
  tekst: string;
}

/** De toestand van samen bewerken, zoals het paneel haar toont. */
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
  /** De blokken van het document, voor de kaart met de cursors van de anderen. */
  kaart: SwKaartBlok[];
  /** Een ander wijzigde opmaakprofielen en legde een versie vast; kan: deze editor kan ze overnemen. */
  stijlenOvernemen: { versie: number; door: string; kan: boolean } | null;
  banners: SwBanner[];
  melding: string | null;
}

export interface SwKaartBlok {
  id: string;
  soort: "alinea" | "kop" | "lijst";
  niveau: number;
  lengte: number;
  begin: string;
}

export interface SwKaartje {
  kaartje: string;
  adres: string;
  recht?: "schrijven" | "lezen";
}

/** Wat de werkomgeving voor samen bewerken geeft; het paneel vraagt het kaartje bij de integratielaag. */
export interface SamenwerkenBron {
  koppel(o: {
    object: string;
    kaartje: (modus?: SwModus) => Promise<SwKaartje>;
    /** Het bestand van een vastgelegde versie (base64), om opmaakprofielen over te nemen. */
    haalVersie?: (versie: number) => Promise<{ inhoud: string; formaat: string }>;
  }): void;
  ontkoppel(): void;
  abonneer(f: (s: SamenwerkStand) => void): () => void;
  doeMee(modus?: SwModus): Promise<void>;
  weiger(): void;
  verlaat(): Promise<void>;
  zetModus(m: SwModus): void;
  beantwoord(vraagId: string, besluit: SwBesluit): void;
  vraagToegang(): void;
  draagOver(sub: string): void;
  gaNaar(blok: string, kolom?: number): Promise<void>;
  /** Het paneel legde een versie vast: de anderen horen het (en kunnen opmaakprofielen overnemen). */
  versieVastgelegd(v: { versie: number }): void;
  neemStijlenOver(): Promise<void>;
  sluitBanner(id: number): void;
}

/** Zoeken op naam in de bestanden van de medewerker (OA-ontwerp woo, fase 3). */
export interface Schijven {
  naam: string;
  zoek(woorden: string[], niet: string[], maximaal: number): Promise<{ bestanden: import("@digitaalgemeengoed/oa-contract").SchijfTreffer[]; compleet: boolean }>;
  tonen?(id: string): Promise<void>;
  openen?(id: string): Promise<void>;
}

export declare function Paneel(props: PaneelProps): JSX.Element;

/** Plaatst het paneel in een element van de werkomgeving; geeft een functie terug die het weer weghaalt. */
export declare function plaatsPaneel(
  element: HTMLElement,
  adapter: Adapter,
  opties?: Omit<PaneelProps, "adapter">,
): () => void;

export declare const MODULES: ModuleInfo[];
/** Naam van de DOM-gebeurtenis op window waarmee een host een opdracht stuurt. */
export declare const GEBEURTENIS: "oa-assistent";
/** Stuurt een opdracht naar het paneel op deze pagina: een module tonen, of beoordelen. */
export declare function stuurOpdracht(o: Opdracht): void;
/** Het pictogram van een module als svg-tekst, voor werkbalken buiten het paneel. */
export declare function icoonSvg(id: ModuleId, kleur?: string, grootte?: number): string;
export declare function isModule(x: unknown): x is ModuleId;
