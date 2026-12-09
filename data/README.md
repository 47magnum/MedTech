# Fake podaci za demo

Generisano skriptom `scripts/generate_fake_data.py` (deterministički, isti rezultat svaki put):

```bash
python scripts/generate_fake_data.py
```

Odeljenja, grupe i grane pozajmica prate dijagram tima. Raspored kolona je u glavnom `README.md`, deo 6.

## Šta je u podacima

- **16 odeljenja u 5 grupa** (`odeljenja.csv`, `grupe.csv`).
- **Dve vrste rada** (`odeljenja.tip_rada`):
  - `24/7`: dan + noć, smene od 12 h, svaki dan (MED_SURG, ONCO, ED, PCU, ICU, GYN_OB, PED, REHAB, GERI, ISOL, PSIH);
  - `dnevno`: samo dan, smene od 8 h, ponedeljak–petak (PACU, AESTH_SURG, MED_AESTH, DAY_HOSP, CLINIC).
- **212 sestara**, sa charge nurse u svakom odeljenju.
- **Graf odeljenja (`veze_odeljenja.csv`):** 17 usmerenih grana sa težinama `w` iz dijagrama. Grana `ICU → PCU, 3` znači da sestra sa ICU može na PCU, ali ne i obrnuto.
- **Graf sestara (`veze.csv`):** svaka sestra ima vezu do matičnog odeljenja (1.0) i do svakog odeljenja do kog vodi grana iz njenog matičnog. `tezina` od 0 do 1 kaže koliko dobro sestra poznaje to odeljenje.
- **Raspored za 2 nedelje:**
  - prošla nedelja (7–13. 12. 2026), za računanje opterećenja;
  - nedelja koju planiramo (14–20. 12. 2026).
  - **Demo „danas“ = 2026-12-13** (`pravila.csv` → `demo_danas`).
- **3 nedelje istorije pacijenata** (23. 11. – 13. 12.), tako da je prosek za svaki dan u nedelji tačno očekivana vrednost. Dnevna odeljenja nemaju redove za vikend i noć.
- `izmene_menadzera.csv` i `pozajmice.csv` imaju samo zaglavlje: pune se tokom demoa.

### Odeljenja u koja niko ne može da se pozajmi

Prema dijagramu, do ovih 8 odeljenja ne vodi nijedna grana: **ICU, ED, ONCO, MED_AESTH, GYN_OB, GERI, ISOL, PSIH**. **PSIH** (psihijatrija) nema ni izlaznu granu: niti pozajmljuje, niti prima sestre. Kada njima fali sestra, sistem treba da kaže da pozajmica nije dozvoljena i da je potrebna dodatna smena ili agencija.

### Otvoreno pitanje: šta znači `w`

Težine su prepisane iz dijagrama. Tim treba da odluči da li manje `w` znači bolji prelaz („cena“) ili lošiji. Demo scenariji ispod ne zavise od toga.

## Namerno ubačeni problemi (nedelja 14–20. 12.)

Sve ostale smene su tačno popunjene (**OK**).

| Smena | Odeljenje | Potrebno | Raspoređeno | Preporuka |
|---|---|---|---|---|
| uto 15. 12. dan | PCU | 5 (14 pacijenata, 1:3) | 4 | **+1** |
| uto 15. 12. dan | ICU | 5 | 6 (uklj. Ana) | **−1 je u redu** |
| uto 15. 12. dan | ED | 4 | 5 (uklj. Ivana) | **−1 je u redu** |
| čet 17. 12. noć | MED_SURG | 5 | 4, **bez charge nurse** | **+1** + upozorenje |
| čet 17. 12. noć | PCU | 4 | 5, od toga 2 charge (uklj. Jelena) | **−1 je u redu** |
| čet 17. 12. dan | ICU | 5 | 4 | **+1**, ali nema dozvoljene pozajmice |
| uto 15. 12. dan | PACU | 3 | 2 | **+1** |
| uto 15. 12. dan | AESTH_SURG | 2 | 3 | **−1 je u redu** |
| sre 16. 12. dan | PED | 3 | 2 | **+1** |
| sre 16. 12. dan | GYN_OB | 3 | 4 | **−1 je u redu** |
| čet 17. 12. noć | REHAB | 2 | 1 | **+1** |
| čet 17. 12. noć | GERI | 3 | 4 | **−1 je u redu** |
| pet 18. 12. dan | DAY_HOSP | 3 | 2 | **+1** |
| pet 18. 12. dan | ONCO | 3 | 4 | **−1 je u redu** |
| sub 19. 12. dan | MED_SURG | 4 | 3 | **+1** |
| sub 19. 12. dan | ED | 4 | 5 | **−1 je u redu** |

## Ključne sestre iz demo scenarija

| ID | Ime | Matično | Veza u grafu | Zašto je bitna |
|---|---|---|---|---|
| N001 | Ana Petrovic | ICU | PCU 0.7 (grana ICU → PCU, w=3) | radi uto dan u ICU (višak), nisko opterećenje → **prvi izbor za PCU** |
| N002 | Marko Jovanovic | ED | PCU **0.8** (najjača) | radio sub, ned, pon zaredom; uto bi bila 4. smena zaredom → **sistem ga zaobilazi** |
| N003 | Ivana Nikolic | ED | PCU 0.6 (grana ED → PCU, w=3) | radi uto dan u ED (višak) → **drugi izbor** kada menadžer podigne PCU na 6 |
| N004 | Jelena Markovic | PCU, charge | MED_SURG 0.75 (grana PCU → MED_SURG, w=3) | radi čet noć u PCU, gde su 2 charge → **pokriva charge nurse u MED_SURG** |

Ostale sestre koje rade te iste smene imaju slabu vezu (0.3) do ciljnog odeljenja, pa je izbor u demu jasan bez obzira na tačnu formulu.

## Preopterećene sestre

Po jedna sestra u svakom `24/7` odeljenju (11 ukupno) je prošle nedelje radila **4 smene (48 h, 8 h prekovremeno)**. Služe da se na ekranu opterećenja vide sestre „u crvenom“.

## Očekivan rezultat greedy algoritma

Uz formulu `ocena = težina_veze − 0.5 × (opterećenje / 100)`, gde je kandidat samo sestra čije matično odeljenje ima granu do odeljenja kome fali osoblje:

1. **PCU uto dan (+1):** Ana (ICU → PCU). Marko odbijen: 4. smena zaredom.
2. Menadžer podiže PCU uto dan na 6 (**+2**): drugi predlog je Ivana (ED → PCU).
3. **MED_SURG čet noć (+1, fali charge):** Jelena (PCU → MED_SURG).
4. **ICU čet dan (+1):** nema kandidata, jer nijedna grana ne vodi u ICU.
5. Dodatni parovi (više predloga za menadžera), po jedan predlog iz odeljenja sa viškom:
   PACU uto dan ← AESTH_SURG, PED sre dan ← GYN_OB, REHAB čet noć ← GERI,
   DAY_HOSP pet dan ← ONCO, MED_SURG sub dan ← ED. Ukupno 7 predloga i 1 smena bez kandidata.

Ako se promeni seed ili brojke u skripti, scenario treba ponovo proveriti.
