# Jövőbeli fejlesztési terv és bővítési ütemterv (`future.md`)

Ez a dokumentum a **3D Litofán & Dombor STL Stúdió** hosszú távú bővítési és üzemi ütemtervét rögzíti a **The3DAI** (`the3dai.com` és `the3dai.com/lithophane-generator`) és a **Cookiecad Designer** (`app.cookiecad.com`) funkciókészletének elemzése, valamint a saját domainen futó, fizetős webes szolgáltatás (mobil-első elrendezés, JSON-alapú menü és nyelvválasztás, e-mailes belépés, profil/előfizetés-kezelés, kvótázott előzmények és CMS) követelményei alapján.
A stílus, kinézet, funkció és végcél a "the3dai.com"-hez hasonló oldal lenne.

---

## 1. Referenciaoldalak elemzése (Benchmark)

### 1.1. Mit tud a `the3dai.com` és a `the3dai.com/lithophane-generator`?
* **Letisztult, gyors kliensoldali litofán munkafolyamat:**
  * Drag & drop képfeltöltés, minőségi előbeállítások (*Draft 0.4 mm / Standard 0.25 mm / Fine 0.15 mm*, akár 800 mintavételi pontig).
  * Valós idejű **threeViewport.js.js (WebGL)** 3D előnézet forgatással és nagyítással + külön átvilágított (*Backlit*) előnézet.
  * Külön részletezett 3D nyomtatási ajánlások (rétegmagasság, sebesség, tájolás, kitöltés).
* **A `the3dai.com` bal oldali eszközkészletének (3D Print Generators & Mesh Tools) fő moduljai:**
  * *Kép és szöveg alapú generátorok:* Image to STL, PNG/JPG/SVG to STL, 3D Text Generator, Add Text to STL (domborítás/gravírozás meglévő STL-re), Text Flip Generator (két oldalról két különböző szót mutató 3D felirat), Stamp Generator (pecsétnyomó), QR Code 3D Print (Wi-Fi / URL QR-kód biléta), Braille STL Generator.
  * *Kreatív és használati tárgy generátorok:* Keychain Generator (kulcstartó akasztóval), Nameplate Generator (névtábla), Coaster Generator (poháralátét), Lamp Shade Generator (lámpabúra), Filament Painting Generator (többszínű HueForge-jellegű rétegkép), Miniature Paint Scheme Generator, Vase / Box / Ring / Gear / Hinge / Thread / Spring Generator.
  * *3D nyomtatási kalibráló és hálókezelő eszközök:* Bed Level Test, Overhang Test, Retraction Test, Temperature Tower, Tolerance Test, E-Steps & Flow Rate kalkulátor, STL Viewer, STL Cross Section Viewer (metszetnézet), Compare STL Files, Thicken STL, STL Repair.

### 1.2. Mit tud az `app.cookiecad.com`?
* **Képből és SVG-ből 3D nyomtatható formázók és domborműves pecsétek:**
  * **Kiszúrók (Cutters):** Külső kontúr felismerése képből/SVG-ből, állítható falvastagság, vágóél-vékonyítás (tapered blade), lekerekített fogóperem (rounded handle).
  * **Domborműves lenyomatok és pecsétek (Imprints & Stamps):** Belső vonalak és tónusok kiemelése mélységgörbével (*depth curve*), illesztett kivágó + nyomópecsét párosítás (*Cutter + Stamp*), külön nyomtatható fogantyú és foglalat (*handle / socket*).
  * **Mintázó hengerek (Texture Rollers):** Kép vagy ismétlődő minta (pl. téglakötésben eltolt motívumok) hengeres palástra tekerése, süllyesztett vagy kiemelkedő domborművel.
  * **Sablonok és tortadíszek (Stencils & Cake Toppers):** Összekötő hidakkal (*center bar*) ellátott szórósablonok, névtáblás formák, többdarabos rácsos elrendezés (*Multi-cutter*), egyedi oldalsó feliratozás.
  * **Valós idejű stúdió 3D előnézet (V8):** A modell megjelenítése különböző felületeken (márvány, fa, színes háttér) és élethű filament anyagokkal (csillámos, selyem, matt PLA), valamint a lenyomat előnézete.

---

## 2. Eddigi döntések és architektúrális alapelvek összefoglalása

1. **Moduláris felépítés és dokumentálás:** A projekt minden függvénye külön `.js` fájlban helyezkedik el, magyar nyelvű összefoglaló fejléccel és magyarázó kommentekkel, a szerkezeti térképet külön dokumentumban (`fajlok.md`) tartva.
2. **Mobil-első (Mobile-first) webalkalmazás saját domainen:** A felületet úgy alakítjuk ki, hogy mobilon és tableten is kényelmesen működjön; a nagy képernyőn a szerkesztő és a 3D nézet kapja a fő teret, a menü pedig összecsukható/kicsinyíthető (mobilon becsúszó fiókként).
3. **JSON-alapú menü- és nyelvi rendszer:** A tömb alapú XML helyett JSON-t használunk a kategorizált, kereshető készlet-/alakzatmenühöz (`catalog.json`) és a többnyelvűsítéshez (`locales/*.json`), mert natívan illeszkedik a JavaScripthez, könnyen bővíthető és jól kezeli a hiányzó kulcsokat.
4. **Kliensoldali 3D számítás + szerveroldali fiók-, kvóta- és fizetéskezelés:** A dombormű-számítás, a Three.js előnézet és a bináris STL-generálás továbbra is a felhasználó böngészőjében fut (alacsony szerverterhelés mellett), míg a bejelentkezés, az előfizetési státusz, a mentett projekt-előzmények és a hírek/CMS szerver- és adatbázisoldalon működnek.
5. **Költséghatékony előzménykezelés STL-fájlok tárolása nélkül:** Az elkészült `.stl` fájlokat nem mentjük az adatbázisba/tárhelyre (mivel a paraméterekből és a forrásképből újra legenerálhatók). Az előzményekben a beállított paramétereket és a forráskép hivatkozását tároljuk, csomagonkénti darabszámlimittel (pl. kisebb csomagban 5 db, nagyobb csomagban 50 db): ha a limit betelt, új kép/projekt mentése előtt a felhasználónak törölnie kell egy régebbit (vagy csomagot kell bővítenie).
6. **Jelszó nélküli e-mailes belépés (Magic Link / OTP):** A bejelentkezés e-mail-címre küldött egyszer használatos belépőlinkkel vagy kóddal történik, ami biztosítja a valós e-mail-cím használatát és mentesít a jelszókezeléstől.
7. **Profil, előfizetés-életciklus és fizetési webhookok:** A profil menüben látszanak az alapadatok, az előfizetés, a hátralévő idő számlálója, az előzménykvóta-kihasználtság, valamint a csomagbővítés és lemondás. A fizetési szolgáltató (pl. Stripe, Barion, SimplePay) hitelesített **webhook** értesítései frissítik szerveroldalon a csomagot és a lejárati időt (`current_period_end`). A kifizetett időszak végéig a funkciók elérhetők; a lejárat után csak a profil és megújítás látható, az STL-generálás és letöltés le van tiltva.

---

## 3. Fejlesztési ütemterv (Fázisok)

### 1. Fázis — Mobil-első Felület, JSON Menü (`catalog.json`) és JSON Nyelvi Motor (`i18n`) *(Prioritás: Azonnali)*
* **Összecsukható/kicsinyíthető menüsor és kereshető kategória-készlet:**
  * Bal oldali, kinyitható kategóriákból álló és kulcsszóra/címkére kereshető menü (`Litofán`, `Dombor` és az alakzat-/eszközkategóriák), amely asztali nézetben összecsukható, mobilon pedig fiókként nyílik, hogy a szerkesztő minél több helyet kapjon.
* **JSON-alapú többnyelvűsítés (`locales/hu.json`, `locales/en.json` stb.):**
  * Nyelvválasztó, `localStorage` mentés, alapértelmezett/visszaeső nyelv kezelése.
* **Mobil-barát érintőfelületek és relatív útvonalak:**
  * Kényelmes érintési méretek, reszponzív elrendezés és kizárólag relatív hivatkozások.

### 2. Fázis — 3D Renderelő Csere (Three.js) és Érintéses / Pinch-to-Zoom Navigáció *(Prioritás: Azonnali / Magas)*
* **Three.js WebGL motor bevezetése:**
  * A korábbi szoftveres/2D-canvas vetítés lecserélése hardveresen gyorsított **Three.js** renderelőre sima csúcsnormálokkal, irányított és környezeti fényekkel, valamint választható anyagokkal/megvilágítással (pl. átvilágított litofán, illetve fém/selyem/matt felületek Dombor módban).
* **Telefonos és asztali 3D vezérlés:**
  * Egyujjas forgatás, **kétujjas csippentés (`pinch-to-zoom`)** a renderelt 3D modellbe való nagyításhoz/kicsinyítéshez, görgős zoom asztalon, valamint gyors nézet- és nagyításgombok.

### 3. Fázis — Egységes Litofán & Dombor Mód, Alakzatkönyvtár és Élsimított Háló *(Prioritás: Magas)*
* **Azonos beállítási kör a `Dombor` módban is:**
  * A `Litofán` mód összes méret-, pozicionálási (`X/Y` eltolás, nagyítás), optikai és **alakzatkövető keret** beállítása működjön a `Dombor` módban is, kiegészítve a dombormű-specifikus paraméterekkel (alaplap vastagság, kiemelkedés mélysége, egy-/kétoldalas mód, tükrözés, szegélygyűrű).
* **Bővített 2D és 3D alakzatkészlet + pontos keretkövetés:**
  * Kör, ovális/ellipszis; egyenlő oldalú, egyenlő szárú és derékszögű háromszög; négyzet, téglalap, lekerekített sarkú téglalap, rombusz, paralelogramma, trapéz, deltoid; öt-, hat-, hét-, nyolc-, tíz-, tizenkétszög és szabad $N$-szög; félkör, körcikk, körgyűrű, félhold, ív, hullám; csillagok (4, 5, 6, 8, 12+ ágú), kereszt, szív, villám, felhő, nap, nyilak, szövegbuborékok és szalagok; valamint 3D hordozó testek (kocka, téglatest, henger, kúp, gömb, gúla/piramis, hasáb/prizma).
* **Pixeles élek megszüntetése és finomítható felbontás:**
  * Magasabb mintavételi felbontás, sub-pixel interpoláció és perem-illesztett háromszögelés, hogy a 3D modell élei és görbületei simák legyenek.

### 4. Fázis — Felhasználói Fiók, E-mailes Belépés, Előzménykvóta és Előfizetések *(Prioritás: Magas)*
* **Jelszó nélküli e-mailes belépés:**
  * Egyszer használatos belépőlink vagy kód küldése validált e-mail-címre, biztonságos munkamenet-kezeléssel.
* **Adatbázis-séma és előzmény-visszatöltés (STL nélkül):**
  * Felhasználói fiók adatok, mentett projektek (`mode`, `shape_id`, `parameters_json`, `source_image_ref`, időbélyegek) és csomagonkénti darabszámlimit (pl. 5 db vs. 50 db).
  * Ha a keret betelt, új elem mentése/feltöltése előtt a felhasználónak törölnie kell egy meglévő előzményt (vagy csomagot kell váltania).
* **Profil menü, számláló és fizetési webhookok:**
  * Profil nézet alapadatokkal, csomaginformációval, **hátralévő előfizetési idő számlálóval**, előzmény-számlálóval, csomagbővítéssel és lemondással.
  * Szerveroldali fizetési webhook-feldolgozás (pl. Stripe, Barion, SimplePay) a csomagaktiváláshoz, megújításhoz, lemondáshoz és lejárathoz; lejárt előfizetés esetén csak a profil és a megújítás érhető el, a generálás és letöltés zárolva van.

### 5. Fázis — CMS / Hírek, Kiegészítők és Kreatív Generátorok *(Prioritás: Közepes / Távlati)*
* **CMS / Adminisztráció:**
  * Hírek, karbantartási értesítők, nyomtatási útmutatók és tájékoztató oldalak kezelése (ajánlott biztonságos megoldásként pl. **PocketBase** vagy **Supabase** mellé illesztett **Directus** / **Strapi**).
* **Kiegészítők és funkcionális rögzítők:**
  * 3D szöveg (dombor/vésett, ívelt körfelirat), akasztófül/kulcstartó-gyűrű, talp/LED-tartó, 360°-os lámpabúra.
* **Cookiecad- és The3DAI-jellegű modulok:**
  * Kiszúrók és nyomópecsétek (SVG/kép kontúrkövetéssel), mintázó hengerek, QR-kód biléták, réteges színes képek (HueForge-jellegű rétegterv), STL nézegető/metszet és nyomtatókalibráló tesztek.

---

## 4. Technikai irányelvek a további fejlesztésekhez
* **Külön fájl, tiszta kommentelés:** Minden új függvény és modul külön fájlba kerül, magyar fejléc-összefoglalóval és soronkénti kommentekkel.
* **Kliensoldali generálás, szerveroldali jogosultság:** Az STL-előállítás a böngészőben fut, míg az előfizetés-ellenőrzés, a webhookok és a kvóták szerveroldalon érvényesülnek.
