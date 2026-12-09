# Pozajmica sestara: specifikacija projekta (hakaton)

> Radni naziv. Ovaj dokument opisuje šta aplikacija radi, za koga je i kako je sastavljena.
> Na hakatonu je bitno da **ideja radi**: podaci su izmišljeni (fake), a pravimo same funkcionalnosti.

---

## 1. Ukratko

Aplikacija za **američke bolnice sa više odeljenja (departments)** koja:

1. prikuplja od sestara **dostupnost i preferencije**, na primer „spremna sam da radim 3 dana ove nedelje";
2. pravi jednostavnu **prognozu** potrebnog broja sestara po odeljenju i smeni;
3. menadžeru daje **preporuke** po odeljenju i smeni: „+1 sestra", „−1 je u redu", „OK";
4. predlaže **pozajmice sestara između odeljenja**, tako da se manjak pokrije bez prekovremenog rada i bez preopterećivanja istih ljudi;
5. poštuje **minimalne zahteve**, na primer najmanje jednu charge nurse (glavnu sestru smene) po odeljenju.

**Ciljevi:** manje prekovremenog rada (overtime) i manje preopterećenih sestara.

**Rečenica za pitch:** „Sestre kažu koliko mogu, mi rasporedimo pametno, i niko ne radi prekovremeno ni preko svojih granica."

---

## 2. Problem

- Američke bolnice rade najčešće u **smenama od 12 sati** (7–19h i 19–7h), obično **3 smene nedeljno** za puno radno vreme.
- Kada odeljenju fali sestra, rupa se najčešće pokriva **prekovremenim radom** ili **agencijom**. Prekovremeni rad se plaća oko 1,5 puta više, pa kada postane redovan, može biti skuplji i od agencije.
- Prekovremeni rad i dugi nizovi smena **iscrpljuju sestre** i povećavaju rizik od grešaka i odlaska sa posla.
- Odeljenja često imaju viška i manjka u **istoj smeni**, ali niko nema pregled celog sistema, pa se ne pozajmljuje pametno.

### Postojeći alati (SAD)

UKG (Kronos), symplr, ShiftWizard, QGenda, NurseGrid i drugi pokrivaju raspored, zamenu smena i popunjavanje praznih smena.

**Naša razlika:**
- preporuke su jasne i direktne: **„+1 / −1 / OK"** po odeljenju i smeni;
- pozajmice biraju sestre koje su **najmanje opterećene**, a ne uvek iste;
- sistem aktivno **izbegava prekovremeni rad** i prati **opterećenje** svake sestre.

---

## 3. Uloge

| Uloga | Šta vidi i radi |
|---|---|
| **Sestra** | unosi dostupnost i preferencije; vidi **kalendar**: kada radi i na kom odeljenju |
| **Menadžer** | ima **kalendar unapred** sličan sestrinom, ali za sva odeljenja, sa preporukama (+1 / +2 / −1 / OK) po danu i smeni; **menja parametre** (broj sestara, charge nurse, odnos pacijenata po sestri, pravila); vidi prognozu, predloge pozajmica i opterećenje sestara; odobrava predloge |

**Važno:** sestra **ne bira** da li će biti pozajmljena na drugo odeljenje. Raspored i pozajmice određuje sistem, a odobrava menadžer. Sestra samo vidi rezultat u kalendaru.

---

## 4. Funkcionalnosti

### 4.1 Unos sestre (preferencije)
- **Koliko smena želi/može** u periodu: npr. „3 smene ove nedelje".
- **Dani kada može / ne može** da radi.
- **Preferencija dan/noć** (meka želja).
- Ništa drugo: bez biranja odeljenja i bez prihvatanja ponuda.

### 4.2 Kalendar sestre
- Prikaz po danima: **datum, smena (dan/noć), odeljenje**.
- Pozajmica se vidi kao smena na drugom odeljenju, sa oznakom „float".

### 4.3 Prognoza (jednostavna, bez mašinskog učenja)
Za početak dovoljno:
1. **Očekivan broj pacijenata (census)** = prosek za isti dan u nedelji iz poslednjih 4–8 nedelja (iz fake podataka).
2. Po potrebi ručni **faktor** (npr. +10% zimi zbog gripa, ili najavljen događaj).
3. **Potreban broj sestara** = zaokruženo naviše (pacijenti / odnos za to odeljenje).
   - Odnos se podešava po odeljenju, na primer ICU 1:2, med-surg 1:5 (primer vrednosti).

Kasnije, kada bude više podataka, prognoza može da se zameni boljim modelom bez promene ostatka sistema.

### 4.4 Preporuke za menadžera (+1 / −1 / OK)
Za svako odeljenje i smenu:

| Stanje | Preporuka |
|---|---|
| raspoređeno < potrebno | **+1** ili **+2** (koliko fali) |
| raspoređeno > potrebno, a minimum je ispunjen i bez te sestre | **−1 je u redu** (sestra može da se pozajmi ili ostane slobodna) |
| raspoređeno = potrebno | **OK** |
| fali charge nurse | **upozorenje**, bez obzira na ukupan broj |

### 4.5 Minimalni zahtevi po odeljenju
Podešavaju se za svako odeljenje:
- najmanji broj sestara po smeni;
- najmanje **1 charge nurse** po smeni (ili više, po podešavanju);
- potrebne kvalifikacije (npr. ICU, pedijatrija).

Odeljenje nikad ne sme pasti ispod minimuma, ni kada pozajmljuje sestru.

### 4.6 Graf „ko gde može da se prebaci"
Osnova za pozajmice je **graf**:
- **Čvorovi** su sestre i odeljenja.
- **Veza** sestra → odeljenje znači da sestra **može** da radi na tom odeljenju (ima kvalifikaciju).
- Svaka veza ima **težinu** od 0 do 1, odnosno koliko je ta sestra dobro rešenje za to odeljenje:
  - 1.0 = matično odeljenje;
  - visoko = često je radila tamo ili je odeljenje slično (npr. ICU ↔ Cardiology);
  - nisko = ima kvalifikaciju, ali tamo skoro nije radila.
- Graf se **menja**: posle svake pozajmice veza jača, a nova veza nastaje kada sestra dobije novu kvalifikaciju.

Primer:
```
Ana   ──1.0──► Med-Surg   (matično)
Ana   ──0.6──► ICU        (ICU kvalifikacija, radila 3 puta)
Marko ──1.0──► Emergency  (matično)
Marko ──0.8──► ICU        (često radi tamo)
Marko ──0.3──► Pediatrics (ima kvalifikaciju, retko)
```

### 4.7 Predlozi pozajmica
Kada jedno odeljenje ima „+1", a drugo „−1 je u redu", sistem u grafu traži sestru koja može da pređe i predlaže pozajmicu:
- mora postojati **veza u grafu** do odeljenja kome fali sestra;
- odeljenje koje pozajmljuje ostaje iznad **minimuma** (uključujući charge nurse);
- prednost imaju sestre sa **jačom vezom** u grafu i **manjim opterećenjem** (vidi 4.8);
- ne sme se napraviti **prekovremeni rad** (preko 40 h nedeljno) ako postoji drugo rešenje;
- poštuju se **dostupnost i preferencije** sestre (npr. ne više od 3 smene ako je tako navela).

Ako nema sestre koja može da se pozajmi, preporuka ostaje „+1" uz napomenu: „nema slobodnih, potrebna dodatna smena ili agencija".

**Opciono:** lanac pozajmica (A → B → C) kada direktna pozajmica nije moguća zbog kvalifikacija.

### 4.8 Opterećenje sestre (protiv preopterećenja)
Jednostavna ocena opterećenja za svaku sestru, npr. 0–100, iz:
- sati u poslednjih 7 dana;
- broja **uzastopnih smena** (npr. više od 3 smene od 12 h zaredom = visoko opterećenje);
- broja **pozajmica (float) ovog meseca**;
- prekovremenih sati ovog meseca;
- prelaska sa noćne na dnevnu smenu bez dovoljnog odmora.

Sistem pri pozajmicama i popunjavanju bira sestre sa najnižim opterećenjem, a menadžer vidi listu sestara koje su „u crvenom".

### 4.9 Pravila (podesiva)
- najviše X uzastopnih smena (primer: 3);
- najmanje Y sati odmora između smena (primer: 10–12 h);
- nedeljni limit sati pre prekovremenog (primer: 40 h);
- nema prelaska noć → dan bez slobodnog dana između (primer pravila).

> Sve vrednosti su primeri za demo i stoje u podešavanjima.

---

## 5. Kako radi: tok podataka

```
Fake istorija pacijenata ──► PROGNOZA (prosek + faktor) ──► potrebno sestara po odeljenju i smeni
                                                                   │
Raspored + dostupnost sestara ─────────────────────────────────────┤
Minimalni zahtevi (charge nurse, kvalifikacije) ───────────────────┤
                                                                   ▼
                                                PREPORUKE: +1 / −1 je u redu / OK
                                                                   │
GRAF (ko gde može + težine) ────────────────────────────────────────┤
Opterećenje sestara + pravila ──────────────────────────────────────┤
                                                                   ▼
                                                PREDLOZI POZAJMICA ──► menadžer odobrava
                                                                   │
                                                                   ▼
                                                Odobrena pozajmica jača vezu u grafu
                                                                   │
                                                                   ▼
                                                Kalendar sestre se ažurira (datum, smena, odeljenje)
```

---

## 6. Podaci: CSV fajlovi (bez baze za sada)

Za hakaton nema baze. Svi podaci su u **CSV fajlovima** u folderu `data/`. Backend ih učita pri pokretanju (npr. `pandas.read_csv`), radi sve u memoriji, a kada se nešto promeni (sestra unese dostupnost, menadžer odobri pozajmicu) **upiše nazad** u CSV.

### Ulazni fajlovi

| Fajl | Kolone | Napomena |
|---|---|---|
| `odeljenja.csv` | `id, naziv, odnos_pacijenata_po_sestri, min_sestara, min_charge_nurse, potrebne_kvalifikacije` | kvalifikacije odvojene sa `;` (npr. `ICU;ACLS`) |
| `sestre.csv` | `id, ime, maticno_odeljenje_id, je_charge_nurse, kvalifikacije` | `je_charge_nurse` = `1` ili `0` |
| `raspored.csv` | `sestra_id, datum, smena, odeljenje_id, je_pozajmica` | `smena` = `dan` ili `noc` (12 h) |
| `dostupnost.csv` | `sestra_id, nedelja_od, broj_smena_zeli, preferencija` | `preferencija` = `dan`, `noc` ili `svejedno` |
| `dostupnost_dani.csv` | `sestra_id, datum, status` | `status` = `moze`, `ne_moze` ili `radije_ne` |
| `pacijenti_istorija.csv` | `odeljenje_id, datum, smena, broj_pacijenata` | 8 nedelja fake istorije |
| `veze.csv` | `sestra_id, odeljenje_id, tezina, broj_smena_tamo, poslednji_put` | **graf** „ko gde može" |
| `slicnost_odeljenja.csv` | `od_id, do_id, vrednost` | za početne težine (ICU ↔ Cardiology = visoko) |
| `pravila.csv` | `kljuc, vrednost` | npr. `max_uzastopnih,3` · `min_odmor_h,10` · `nedeljni_limit_h,40` |

### Izlazni fajl

| Fajl | Kolone | Napomena |
|---|---|---|
| `pozajmice.csv` | `id, sestra_id, od_odeljenja, do_odeljenja, datum, smena, razlog, status` | `status` = `predlog`, `odobreno` ili `odbijeno` |

### Šta se ne čuva, nego računa u kodu
- **prognoza** i **preporuke** (+1 / −1 / OK): iz `pacijenti_istorija.csv`, `odeljenja.csv` i `raspored.csv`;
- **opterećenje sestre**: iz `raspored.csv`;
- **graf** u memoriji: iz `veze.csv` (npr. NetworkX ili običan rečnik).

### Kada menadžer odobri pozajmicu
1. U `pozajmice.csv` status postaje `odobreno`.
2. U `raspored.csv` sestri se menja `odeljenje_id` za tu smenu i `je_pozajmica` = `1`.
3. U `veze.csv` raste `tezina` i `broj_smena_tamo` za tu vezu.

### Primer (`veze.csv`)
```csv
sestra_id,odeljenje_id,tezina,broj_smena_tamo,poslednji_put
N01,MEDSURG,1.0,0,
N01,ICU,0.6,3,2026-11-20
N02,EMERG,1.0,0,
N02,ICU,0.8,9,2026-12-01
N02,PEDS,0.3,1,2026-08-14
```

### Kasnije: prelazak na bazu
Svaki CSV fajl je jedna tabela, pa se kasnije bez problema prebacuje u bazu (npr. SQLite ili PostgreSQL). Najlakše je da sav pristup podacima bude u jednom modulu (npr. `data.py` sa funkcijama `ucitaj_sestre()`, `sacuvaj_pozajmicu()`), pa se pri prelasku menja samo taj modul.

**Napomena:** CSV je dovoljan za demo na jednom računaru. Ako više ljudi istovremeno menja iste podatke, mogu se prepisati jedni drugima, pa za demo neka backend radi kao jedan proces.

---

## 7. Tehnologije (predlog)

| Deo | Tehnologija |
|---|---|
| Podaci | CSV fajlovi u `data/`, učitani preko pandas-a |
| Prognoza | Python/pandas (prosek po danu u nedelji × faktor) |
| Graf | `veze.csv`; u kodu NetworkX ili običan rečnik |
| Predlozi pozajmica | greedy algoritam nad grafom (objašnjen ispod); OR-Tools samo ako ostane vremena |
| Backend | Python (FastAPI) ili ono što tim već koristi |
| Frontend – menadžer | React (tabele, kartice preporuka, lista predloga) |
| Frontend – sestra | mobilni web: forma za dostupnost + kalendar |

### Šta je „greedy" i kako radi sa grafom
**Graf** kaže **ko gde može** da se prebaci. **Greedy** („pohlepni") algoritam je način na koji iz grafa **biramo** koga ćemo prebaciti: rešava rupe jednu po jednu, i za svaku uzima **najbolju sestru u tom trenutku**, bez vraćanja unazad. Jednostavan je za pisanje i objašnjavanje, a za demo daje sasvim dobre rezultate.

Primer: ICU-u fali sestra. U grafu do ICU vode Ana (0.6) i Marko (0.8). Marko ima jaču vezu, ali je na 3 uzastopne smene i blizu overtime-a, pa ga pravila isključuju. Bira se Ana.

### Algoritam predloga, korak po korak
1. Sortiraj sve smene sa „+1" po hitnosti (manjak charge nurse prvo, pa najveći manjak).
2. Za svaku takvu smenu, u grafu nađi sve sestre koje imaju **vezu do tog odeljenja**.
3. Zadrži samo one koje:
   - rade tu smenu na odeljenju koje ima „−1 je u redu" (ili su slobodne i dostupne),
   - nisu potrebne za minimum svog odeljenja,
   - ne krše pravila (uzastopne smene, odmor, nedeljni limit),
   - poštuju svoju dostupnost.
4. Svakoj preostaloj sestri izračunaj **ocenu**, na primer:
   `ocena = težina_veze − 0.5 × (opterećenje / 100)`
5. Izaberi sestru sa **najvećom ocenom** i zapiši predlog sa razlogom: „najjača veza sa ICU među neopterećenim sestrama".
6. Ažuriraj stanje obe strane (jedno odeljenje −1, drugo +1) i pređi na sledeću rupu.
7. Kada menadžer odobri pozajmicu, **povećaj težinu** te veze u grafu.

**Ograničenje:** greedy ne gleda unapred, pa ponekad potroši sestru na prvu rupu koja bi kasnije bila jedina opcija za drugu. Ako ostane vremena, OR-Tools rešava sve rupe odjednom, nad istim grafom.

---

## 8. Fake podaci

- 4–6 odeljenja, npr. ICU, Med-Surg, Emergency, Cardiology, Pediatrics.
- 40–80 sestara, svaka sa matičnim odeljenjem, kvalifikacijama, oznakom charge nurse (oko 1 od 5).
- 8 nedelja istorije broja pacijenata po odeljenju i smeni, sa razlikom vikend/radni dan.
- Dostupnost sestara za narednu nedelju (2–4 smene, nekoliko „ne mogu" dana).
- Početni raspored koji namerno ima nekoliko manjkova i viškova, da bi demo imao šta da reši.
- Nekoliko sestara sa visokim opterećenjem (puno uzastopnih smena), da se vidi da ih sistem zaobilazi.

---

## 9. Ekrani

### Sestra
1. **Unos dostupnosti:** koliko smena želi, dani kada može / ne može, dan ili noć.
2. **Kalendar:** kada radi, koja smena, na kom odeljenju (pozajmice označene).

### Menadžer
Menadžer koristi **isti kalendar kao sestra**, samo sa više informacija i sa mogućnošću izmene.

1. **Kalendar unapred (glavni ekran)**
   - Prikaz po nedelji ili mesecu, za buduće dane.
   - Filter: jedno odeljenje ili sva odeljenja.
   - U svakom danu, za svaku smenu (dan/noć) i odeljenje, mala oznaka u boji:
     - **+1 / +2** (narandžasto): treba dodati sestre;
     - **−1 je u redu** (plavo): ima viška, sestra može da se pozajmi;
     - **OK** (sivo/zeleno): broj odgovara;
     - **ikonica upozorenja**: fali charge nurse.
   - Klik na dan/smenu otvara **detalje**:
     - prognoza: očekivan broj pacijenata i kako je izračunat;
     - koliko je sestara raspoređeno, a koliko potrebno;
     - spisak raspoređenih sestara (charge nurse označene);
     - predlog pozajmice za tu smenu, sa razlogom i dugmadima *Odobri* / *Odbij*.

2. **Izmena parametara direktno iz kalendara**
   U detaljima dana/smene menadžer može da promeni:
   - **potreban broj sestara** za tu smenu (ručno preko prognoze, npr. zna da dolazi grupa pacijenata);
   - **minimalan broj charge nurse**;
   - **faktor prognoze** za taj dan (npr. +20% zbog najavljenog događaja).

   Posle izmene preporuke i predlozi pozajmica se **odmah preračunavaju**, pa menadžer vidi kako se +1 menja u OK ili obrnuto.

3. **Podešavanja odeljenja (trajno)**
   Isti parametri, ali kao podrazumevane vrednosti za odeljenje:
   - odnos pacijenata po sestri;
   - minimalan broj sestara i charge nurse po smeni;
   - potrebne kvalifikacije;
   - pravila smena (uzastopne smene, odmor, nedeljni limit).

4. **Opterećenje sestara:** lista sa ocenom opterećenja, overtime satima i brojem pozajmica; sestre u crvenom na vrhu.

### Ručne izmene u podacima
Ručne izmene za jedan dan/smenu čuvaju se posebno, da ne bi bile pregažene prognozom:

| Fajl | Kolone |
|---|---|
| `izmene_menadzera.csv` | `odeljenje_id, datum, smena, potrebno_sestara, min_charge_nurse, faktor_prognoze` |

Ako za neki dan/smenu postoji red u ovom fajlu, njegova vrednost ima prednost nad prognozom i podrazumevanim podešavanjima. Prazno polje znači „koristi podrazumevano".

---

## 10. Scenario za demo (~3 minuta)

1. **Sestra (telefon):** Ana unosi „3 smene ove nedelje, ne mogu u petak, radije dan". Druga sestra, Marko, unosi „4 smene".
2. **Menadžer, kalendar za narednu nedelju:** u utorak dan vidi
   - ICU: **+1** (prognoza: više pacijenata),
   - Med-Surg: **−1 je u redu**,
   - Cardiology: **OK**, ali u četvrtak noću **upozorenje: fali charge nurse**.
3. **Klik na ICU, utorak dan:** otvaraju se detalji: „prosek za utorak 14 pacijenata, odnos 1:2 → potrebno 7, raspoređeno 6".
   - **Izmena parametra:** menadžer zna da u utorak dolaze 2 planirane operacije i podiže potreban broj na 8. Oznaka se odmah menja u **+2**, a predlozi se preračunavaju.
4. **Predlozi pozajmica:** sistem u grafu nalazi sve sestre koje mogu na ICU. Marko ima najjaču vezu (0.8), ali je već na 3 uzastopne smene i blizu overtime-a, pa ga sistem zaobilazi. Predlaže Anu iz Med-Surg (veza 0.6, nisko opterećenje) i još jednu sestru iz Cardiology za drugo mesto.
5. **Charge nurse upozorenje:** sistem predlaže charge nurse iz Emergency, gde ih te noći ima dve.
6. **Menadžer klikne Odobri.** Oznake u kalendaru postaju **OK**, a veza Ana → ICU u grafu jača (0.6 → 0.65).
7. **Sestra (telefon):** u kalendaru se pojavljuje „utorak, dan, ICU (float)".
8. **Rezultat za nedelju:** pre i posle
   - overtime sati: npr. 36 → 8,
   - smene sa manjkom: 5 → 0,
   - sestre u crvenom (preopterećene): 6 → 1,
   - charge nurse pokrivenost: 100%.

> Brojke u koraku 8 su iz fake podataka i služe samo da pokažu efekat.

---

## 11. Metrike za žiri

- Ukupni **overtime sati** pre i posle.
- Broj smena sa **manjkom** pre i posle.
- Broj **preopterećenih sestara** (ocena opterećenja iznad praga).
- Procenat smena sa ispunjenim **minimumom charge nurse**.
- Koliko su poštovane **preferencije** sestara (npr. % sestara koje su dobile broj smena koji su tražile).

---

## 12. MVP za hakaton

**Obavezno:**
- [ ] fake podaci u CSV fajlovima
- [ ] forma za dostupnost sestre
- [ ] kalendar sestre
- [ ] prognoza (prosek × faktor)
- [ ] kalendar menadžera sa preporukama +1 / +2 / −1 / OK i charge nurse upozorenjem
- [ ] izmena parametara iz kalendara (broj sestara, charge nurse, faktor) sa trenutnim preračunavanjem
- [ ] graf „ko gde može" (`veze.csv` sa težinama)
- [ ] greedy predlozi pozajmica nad grafom, sa razlogom
- [ ] odobri → ažuriran kalendar

**Ako ostane vremena:**
- [ ] ekran opterećenja sestara
- [ ] podešavanja pravila iz aplikacije
- [ ] lanci pozajmica
- [ ] metrike pre/posle na jednoj kartici

---

## 13. Podela posla (predlog)

| Osoba | Zadatak |
|---|---|
| 1 | fake CSV podaci + modul za čitanje i upis (`data.py`) |
| 2 | prognoza + preporuke (+1 / −1 / OK) |
| 3 | graf + algoritam pozajmica + opterećenje sestara |
| 4 | kalendar menadžera + detalji dana i izmena parametara |
| 5 | ekrani za sestru + pitch i demo |

---

## 14. Pitanja koja će žiri verovatno postaviti

- **„Zar ovo već ne postoji?"** → Postoje veliki sistemi za raspored (UKG, symplr…), ali oni su skupi, komplikovani i fokusirani na administraciju. Mi dajemo menadžeru jednu jasnu odluku po smeni (+1 / −1 / OK) i biramo pozajmice tako da štitimo sestre od preopterećenja.
- **„Zašto sestra ne bira da li ide na drugo odeljenje?"** → Sestra unosi dostupnost i preferencije, a sistem raspoređuje u njihovim granicama i bira najmanje opterećene. Tako je raspored pravedan i niko ne mora da „volontira" stalno.
- **„Odakle podaci?"** → Za demo izmišljeni. U praksi iz postojećeg sistema za raspored i bolničkog sistema (broj pacijenata).
- **„Prognoza je previše jednostavna?"** → Namerno: radi sa malo podataka i lako se objasni. Kada bude više istorije, zamenjuje se boljim modelom bez promene ostatka aplikacije.
