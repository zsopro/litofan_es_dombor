# 3D Litofán & Dombor STL Stúdió — Projekt leírás (`projekt.md`)

## 1. A projekt célja és áttekintése
A **3D Litofán & Dombor STL Stúdió** egy teljes egészében böngészőbe futó 3D-nyomtatási előkészítő és STL-generáló alkalmazás. Célja, hogy tetszőleges 2D képből (JPG, PNG, WEBP, stb) nagy pontosságú, azonnal szeletelhető (vízhatlan / manifold) bináris `.stl` modelleket állítson elő, egyenlőrekét fő munkamódban (később a "https://the3dai.com/" oldal mintájára, sok-sok már képessége is lesz:

1. **Litofán:** Átvilágítós, változó falvastagságú 3D dombormű panelek (síklapos vagy hengeresen ívelt kivitelben, választható külső körvonallal és pontos alakzatkövető kerettel).
2. **Dombor:** Kétoldalas (vagy egyoldalas, választható beállítás) domborműves, választható alakzatú, medálok, plakettek és alakzatra vágott dombormintás `.stl` testek, amelyben a **Litofán minden alakzat-, pozicionálási, optikai, felbontási és keretbeállítása** ugyanúgy elérhető és működik.

A projekt moduláris, ES modul (`import`/`export`) felépítésű, minden függvény saját `.js` fájlban helyezkedik el (lásd: `fajlterkep.md`) a célzott, gyors karbantarthatóság és bővíthetőség érdekében.

---

## 2. Felhasználói felület és fő navigáció

### 2.1. Fejléc és kétoldalas módváltó (Group Page)
* **Bal felső cím:** *3D Litofán & Dombor STL Stúdió* + rövid leírás.
* **Műveleti oldalváltó (2 Group Page menüpont):**
  1. **`Litofán`** — Átvilágítós litofán tervezése és STL exportja több alakzatban (catalog.json mappában található.)
  2. **`Dombor`** — Dombormintás érme, medál és egyéb alakzatra szabott 3D dombormű tervezése és STL exportja (catalog.json mappában található.)
* **Állapotjelző jelvény (`meshStats`):** Az aktuális rácsfelbontást és a becsült háromszögszámot mutatja.
* **Képbetöltés (`dropzone`):**
  * Üres állapotban nem jelenít meg hamis fájlnév-szöveget (*„Nincs fájl kiválasztva”*).
  * Új kép betöltésekor minden paraméter visszaáll az ajánlott alapértelmezett értékekre (a kép képarányához igazítva a magasságot, ha a képarány-rögzítés aktív).
  * A képbetöltő blokk alatt gyors módváltó gombok (`Litofán` / `Dombor`) is megtalálhatók.

### 2.2. Élő előnézeti vásznak
* **2D előnézetek:**
  * *Litofán módban:* Importált kép és annak módosításai két külön imageboxban, plusz Szimulált átvilágítási háttérfénykép + feldolgozott vastagságtérkép (valamint színes módban színminta-paletta vagy tükrözött színes hátoldali nyomat).
  * *Dombor módban:* Importált kép és annak módosításai két külön imageboxban, plusz Gradiens-kiegyenlített dombormű térkép (`height_norm`) + alakzatra/maszkra illesztett előnézeti kép.
* **Interaktív 3D előnézeti ablak (WebGL / threeViewport.js alapú továbbfejlesztett renderelő):**
  * Sima, élsimított (Phong/PBR) árnyékolás valódi csúcsnormálokkal és állítható irányított fényforrással, hogy a 3D modell felülete és élei ne legyenek a lehető legszebb és legpontosabb a 3d nyomtatás utáni, kész formához képest.
  * **Asztali vezérlés:** Bal egérgomb húzásával 360°-os forgatás, görgővel zoomolás.
  * **Érintőképernyős / telefonos vezérlés (kötelező javítás):**
    * Egyujjas húzás (`touchmove` / `pointermove`): 3D modell forgatása.
    * Kétujjas csippentés (**pinch-to-zoom**): fokozatmentes belenagyítás és kicsinyítés a renderelt 3D modellbe mobilon és tableten is, valamint opcionális `+` / `−` / `Alaphelyzet` gombok a vászon sarkában.

---

## 3. Egységesített funkciókészlet: Litofán és Dombor mód

A **Dombor** mód megkapja a **Litofán** összes méret-, pozicionálási, képfeldolgozási, alakzat- és keretbeállítását, többféle színben(sejemfehér, fehér, arany, márvány, stb), kiegészítve a dombormű-specifikus paraméterekkel:

### 3.1. Méretek, vastagság és dombormű-mélység
* **Szélesség (mm) és Magasság (mm)** + **Képarány megtartása** jelölőnégyzet.
* **Litofán vastagság:** Legvékonyabb rész (fényes rész, mm) és Legvastagabb rész (sötét rész, mm).
* **Dombor vastagság és kiemelkedés:**
  * Alaplap vastagság (`base_thickness_mm` — a központi mag vastagsága).
  * Dombormű kiemelkedés (`relief_depth_mm` — oldalankénti kiemelkedés mm-ben).
  * Kétoldalas (`±Z`) vagy egyoldalas (`+Z`) dombormű mód, valamint a hátoldali dombormű vízszintes tükrözése.
  * Szegélygyűrű / perem kiemelés (`rim_inner_radius`, `rim_outer_radius`, `rim_height_boost`) kör és egyéb alakzatok szegélyéhez.
* **Alakzatkövető keret (mindkét módban):**
  * **Keretszélesség (mm):** A választott alakzat külső kontúrját pontos távolságmezővel (SDF — *Signed Distance Field*) követő szegély szélessége.
  * **Keret vastagsága (mm):** A keret Z-irányú magassága.

### 3.2. Kép pozicionálása és optikai finomhangolás (Litofán + Dombor)
* **Kép eltolása X (%) és Y (%)**
* **Kép közelítése / nagyítás (%):** 100%–300% között, az X/Y eltolással kombinálva.
* **Fényáteresztés / dombormű iránya:** Standard / Domború (világos = vékony vagy kiemelkedő) vs. Invertált / Vésett (világos = vastag vagy sötét = kiemelkedő).
* **Gamma korrekció, Kontraszt erősítés, Simítás (pixel)** és **Gradiens-kiegyenlítés** (Dombor módban a természetes dombormű-hatásért).
* **Vízszintes tükrözés** és **Litofán színmódok** (Fekete-fehér, Színes paletta, Színes háttér nyomtatása).

### 3.3. Kibővített alakzatkészlet (Litofán és Dombor módban egyaránt)
Minden alakzathoz pontos matematikai körvonal- és távolságfüggvény (SDF) tartozik, így a kivágás és a külső keret minden formánál egyenletes szélességgel követi az alakzat szélét:

1. **Alap kör- és ellipszisformák:**
   * Kör, Ovális (ellipszis)
2. **Háromszögek:**
   * Egyenlő oldalú háromszög, Egyenlő szárú háromszög, Derékszögű háromszög
3. **Négyszögek:**
   * Négyzet, Téglalap, Lekerekített sarkú téglalap (állítható saroksugárral), Rombusz, Paralelogramma, Trapéz, Deltoid
4. **Sokszögek (Poligonok):**
   * Ötszög (pentagon), Hatszög (hexagon), Hétszög (heptagon), Nyolcszög (oktagon), Tízszög (dekagon), Tizenkétszög (dodekagon), valamint szabadon állítható $N$-szög
5. **Ívek és körszeletek:**
   * Félkör, Körcikk (tortaszelet), Körgyűrű (gyűrű/karika), Félhold (sarló), Ív, Hullámos szegélyű panel
6. **Speciális és szimbolikus formák:**
   * Csillagok (4, 5, 6, 8, 12 vagy tetszőleges ágszámmal)
   * Kereszt (pluszjel)
   * Szív, Villám, Felhő, Nap
   * Nyilak (egyszerű nyíl, dupla nyíl, ívelt nyíl, blokknyíl)
   * Szövegbuborékok és szalagok (bannerek)
7. **Térbeli / 3D hordozó testek (vetített vagy teljes 3D hordozófelületre):**
   * Síklapos és hengeresen ívelt hordozó (állítható ívszöggel)
   * Kocka, Téglatest, Henger, Kúp, Gömb, Gúla (piramis), Hasáb (prizma) — a kép domborműve vagy litofán-vastagsága a választott 3D test felületére vagy vetületi alakzatára illesztve.

### 3.4. Hálófinomítás és élsimítás (STL minőség)
* **Magasabb alap- és maximális rácsfelbontás:** Akár 500–800 mintavételi pont a hosszabb oldalon, sub-pixel bilineáris/bikubikus interpolációval.
* **Kontúr-illesztett peremháló (marching squares / perem-simítás):** A görbe és ferde alakzatok széleinél (kör, szív, csillag, háromszög stb.) a peremcsúcsok pontosan az alakzat matematikai görbéjére illeszkednek, megszüntetve a fűrészfogas („pixeles”) lépcsőzetességet a 3D nyomtatott éleken.
* **Többlépcsős Gauss- és normál-simítás** az éles zajtüskék kiszűrésére.

---

## 4. Technikai elvárások és minőségi kritériumok
* **Vízhatlan (Manifold) STL kimenet:** Minden exportált bináris STL fájlnak zárt, önmetszés-mentes, helyes normálvektor-irányú háromszöghálónak kell lennie, amely hiba nélkül megnyitható PrusaSlicer, OrcaSlicer, Bambu Studio és Cura szeletelőkben.
* **Valós idejű 3D renderelő (Three.js):** A korábbi 2D Canvas alapú szoftveres projekció lecserélése hardveresen gyorsított WebGL (`Three.js`) renderelőre, amely:
  * valós idejű árnyékokat, irányított + környezeti fényt és anyagbeállításokat (pl. áttetsző fehér litofán háttérvilágítással, valamint selyem-arany, bronz, ezüst, márvány anyagok Dombor módban) jelenít meg;
  * támogatja a többujjas mobil nagyítást (pinch-to-zoom) és forgatást.
* **Moduláris kódstruktúra:** Minden új funkció külön függvényfájlba kerül, magyar nyelvű fejléc-összefoglalóval és soronkénti kommentekkel.
