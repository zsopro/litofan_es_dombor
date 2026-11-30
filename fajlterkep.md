Mappa- és függvénykiosztás

    Alap felépítés és belépési pont

        index.html — Felületi struktúra és ES modul betöltés (js/main.js)

        styles.css — Vizuális stílusok, reszponzív rács és (i) súgóbuborékok

        js/main.js — Alkalmazás indítása

        js/core/initApp.js — initApp (DOM-hivatkozások, eseménykezelők, requestAnimationFrame ütemezés)

    Geometria (js/geometry/)

        distToSegmentSq.js — distToSegmentSq (pont-szakasz távolság négyzete)

        distToPolygon.js — distToPolygon (előjeles távolság sokszögtől)

        getShapePolygonMm.js — getShapePolygonMm (alakzat csúcspontjai milliméterben)

        signedDistToShapeMm.js — signedDistToShapeMm (előjeles távolság a körvonal-alakzattól a kerethez)

        isInsideShape.js — isInsideShape (pont-az-alakzatban ellenőrzés normalizált koordinátákon)

    Képfeldolgozás (js/image-processing/)

        gaussianSmooth2D.js — gaussianSmooth2D (szeparábilis 2D Gauss-simítás)

        smoothGrid.js — smoothGrid (simítási sugár szerinti rácssimítás)

        percentileSorted.js — percentileSorted (percentilis számítás lineáris interpolációval)

    Litofán (js/lithophane/)

        buildThicknessGrid.js — buildThicknessGrid (vastagságtérkép előállítása képből és optikai paraméterekből)

        mapPoint.js — mapPoint (síkbeli/ívelt 3D pontleképezés)

        updateColorPalette.js — updateColorPalette (színes mód színmintáinak frissítése)

        renderColorBackingCanvas.js — renderColorBackingCanvas (tükrözött színes hátoldali kép rajzolása)

        downloadBackingImage.js — downloadBackingImage (tükrözött háttérkép PNG letöltése)

        printBackingImage.js — printBackingImage (tükrözött háttérkép azonnali nyomtatása)

        renderLitPreviews.js — renderLitPreviews (litofán előnézeti vásznak és 3D minta frissítése)

    Érme / Medál dombormű (js/coin-relief/)

        buildCoinReliefGrid.js — buildCoinReliefGrid (gradiens-kiegyenlített és szegélygyűrűs dombormű rács)

        renderCoinPreviews.js — renderCoinPreviews (érme 2D előnézetek és kétoldalas 3D háló előkészítése)

    STL export (js/stl-export/)

        generateBinarySTL.js — generateBinarySTL (vízhatlan bináris STL generálás és letöltés litofánhoz)

        generateCoinBinarySTL.js — generateCoinBinarySTL (vízhatlan kétoldalas bináris STL generálás érméhez/medálhoz)

    3D renderelő (js/renderer-3d/)

        computeLitLighting.js — computeLitLighting (normálvektor-alapú diffúz és kiemelt fény számítása)

        buildPreview3DMesh.js — buildPreview3DMesh (3D előnézeti lapok összeállítása)

        draw3DMeshToCanvas.js — draw3DMeshToCanvas (perspektivikus vetítés és mélységrendezett rajzolás)

        renderActive3D.js — renderActive3D (aktuális mód szerinti 3D vászon frissítése)

    UI és vezérlők (js/ui-controls/)

        applyRecommendedDefaultsOnLoad.js — applyRecommendedDefaultsOnLoad

        initInfoIcons.js — initInfoIcons

        closeAllInfoPopovers.js — closeAllInfoPopovers

        setOperation.js — setOperation

        formatPairNum.js — formatPairNum

        syncNumFromRange.js — syncNumFromRange

        syncRangeFromNum.js — syncRangeFromNum

        updateBadges.js — updateBadges

        setStatus.js — setStatus

        syncHeightFromWidth.js — syncHeightFromWidth

        syncWidthFromHeight.js — syncWidthFromHeight

        handleFile.js — handleFile