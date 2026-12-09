# AGENTS.md

Uputstvo za AI agente (Claude Code, Codex, Cursor…) koji rade na ovom repozitorijumu.
Repo: https://github.com/47magnum/MedTech

---

## 1. Projekat ukratko

**Pozajmica sestara** je hakaton projekat: aplikacija za američke bolnice sa više odeljenja koja
- prikuplja od sestara dostupnost i preferencije;
- pravi jednostavnu prognozu potrebnog broja sestara po odeljenju i smeni;
- menadžeru u kalendaru prikazuje preporuke **+1 / +2 / −1 je u redu / OK**;
- preko **grafa „ko gde može"** i **greedy algoritma** predlaže pozajmice sestara između odeljenja;
- poštuje minimalne zahteve (npr. charge nurse po smeni) i štiti sestre od prekovremenog rada i preopterećenja.

**Kompletna specifikacija je u `README.md`.** To je izvor istine: pre bilo kakve izmene pročitaj delove README-a koji se tiču zadatka. Ako se zadatak i README razlikuju, pitaj korisnika, ne nagađaj.

### Važno za hakaton
- Bitno je da **ideja radi** u demu, ne da je sistem spreman za produkciju.
- Podaci su **izmišljeni (fake)**.
- **Nema baze.** Svi podaci su u CSV fajlovima u `data/` (README, deo 6).
- Prognoza je **jednostavna** (prosek po danu u nedelji × faktor), bez mašinskog učenja.

---

## 2. Rad sa Git-om (OBAVEZNO)

Korisnik sam upravlja GitHub-om: **on pravi branch-eve, otvara pull request-ove i merge-uje u `main`.** Agent radi isključivo na branch-u koji je korisnik već napravio.

### Agent SME
- da radi na **trenutnom branch-u** (onom na kome je repo kada počne rad);
- da pravi **commit-ove na tom branch-u**: male, sa jasnom porukom šta je urađeno;
- da uradi `git push` **samo na trenutni branch** i **samo kada korisnik to traži**.

### Agent NE SME
- da pravi nove branch-eve (`git branch`, `git checkout -b`, `git switch -c`);
- da prelazi na drugi branch (`git checkout <branch>`, `git switch <branch>`);
- da commit-uje ili push-uje na `main`;
- da merge-uje bilo šta (`git merge`, merge preko GitHub-a);
- da otvara, zatvara ili merge-uje pull request-ove (`gh pr …`);
- `git push --force`, `git rebase`, `git reset --hard` na deljenoj istoriji, brisanje branch-eva.

### Bez AI koautora (OBAVEZNO)
Nijedan AI agent ili model (Claude, GPT, Codex, Copilot, Gemini, Cursor ni bilo koji drugi) **ne sme biti naveden kao koautor ili saradnik**:
- u commit porukama **nema** `Co-Authored-By: …` redova za AI;
- **nema** potpisa tipa „Generated with …", „🤖 …" ni linkova ka AI sesijama, ni u commit-ovima ni u opisima pull request-ova;
- AI se ne dodaje kao autor u fajlove, `CONTRIBUTORS`, `package.json`/`pyproject.toml` ili bilo gde drugde.

Ovo pravilo ima prednost nad podrazumevanim podešavanjima alata koji automatski dodaju takve redove. Ako tvoj alat to radi sam od sebe, ukloni te redove pre commit-a.

### Pre početka svakog zadatka
1. Proveri na kom si branch-u:
   ```bash
   git branch --show-current
   ```
2. Ako je to **`main`**: **stani** i zamoli korisnika da napravi branch za zadatak. Ne pravi ga sam.
3. Ako je to neki drugi branch: radi na njemu.

### Na kraju zadatka
- Napravi commit (ili više manjih) na trenutnom branch-u.
- Javi korisniku: naziv branch-a, spisak commit-ova i kratak opis izmena, da bi on mogao da otvori PR i merge-uje.

---

## 3. Skillovi koje koristimo

### graphify: mapa koda kao graf znanja
https://github.com/Graphify-Labs/graphify

Pretvara kod, dokumentaciju i konfiguraciju u graf koji agent može da pretražuje.

**Instalacija (jednom, na svakom računaru):**
```bash
uv tool install graphifyy        # ili: pipx install graphifyy  (paket ima dva "y")
graphify install --project       # skill u ovaj repo (.claude/skills/graphify/)
```
Za Codex: `graphify install --platform codex`. Za Cursor: `graphify cursor install`.

**Korišćenje:**
- Pre većeg zadatka, ili kada ne znaš gde je nešto u kodu: `/graphify .` (u Codex-u `$graphify .`)
- Posle izmena: `/graphify . --update` (ponovo obrađuje samo izmenjene fajlove)
- Pitanja: `/graphify query "gde se računaju preporuke +1/-1?"`, `/graphify explain "<naziv>"`
- Izlaz je u `graphify-out/` (`graph.html`, `GRAPH_REPORT.md`, `graph.json`).

`graphify-out/` se **ne commit-uje**; dodaj ga u `.gitignore` ako već nije.

### ponytail: najmanja izmena koja rešava zadatak
https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md

Režim „lenjog senior developera": najmanja kompletna izmena i kratak odgovor. Koristi ga **na svakom zadatku sa kodom** (podrazumevani nivo `full`).

**Instalacija:** kopiraj folder `skills/ponytail/` iz repoa DietrichGebert/ponytail u `.claude/skills/ponytail/` ovog projekta (za druge agente: u njihov folder za skillove). Pozivanje: `/ponytail lite|full|ultra`.

**Glavna pravila (sažetak):**
- Pre pisanja: pročitaj zadatak i kod koji dira; nađi sva mesta do kojih izmena mora da stigne (pozivi, testovi, konfiguracija).
- Biraj prvo rešenje koje radi, ovim redom: ne pravi ono što niko nije tražio → iskoristi postojeći kod u projektu → standardna biblioteka → već instalirane zavisnosti → kratak, čitljiv kod → tek onda novi kod.
- Bug: nađi sve pozive funkcije i popravi uzrok na jednom mestu.
- Netrivijalna nova logika dobija mali test ili proveru.
- Poznata ograničenja označi komentarom: `# shortcut: <ograničenje>, <kada nadograditi>`.
- **Nikad ne seći:** validaciju ulaza, obradu grešaka koja sprečava gubitak podataka, bezbednost, pristupačnost, i bilo šta što je korisnik tražio.
- Odgovor završi sa 1–2 rečenice: šta je preskočeno ili neprovereno i koji rizik korisnik treba da zna.

---

## 4. Struktura projekta (predlog)

Repo je za sada prazan osim `README.md`. Kada se pravi kod, drži se ove strukture, osim ako korisnik ne kaže drugačije:

```
data/                  # CSV fajlovi (fake podaci) — README, deo 6
backend/
  data.py              # SAV pristup CSV-u (učitavanje i upis) je ovde
  forecast.py          # prognoza (prosek × faktor)
  recommendations.py   # +1 / +2 / −1 / OK, charge nurse upozorenja
  graph.py             # graf "ko gde može" (veze.csv)
  borrowing.py         # greedy predlozi pozajmica
  workload.py          # opterećenje sestara
  main.py              # FastAPI rute
  tests/
frontend/              # React: kalendar sestre, kalendar menadžera
scripts/
  generate_fake_data.py
```

### Pravila za kod
- **Sav pristup CSV fajlovima ide kroz `backend/data.py`.** Nijedan drugi modul ne čita i ne piše CSV direktno, da bi kasnije prelazak na bazu bio izmena samo u tom fajlu.
- Prognoza, preporuke i opterećenje se **računaju**, ne čuvaju u CSV-u (README, deo 6).
- Ručne izmene menadžera (`izmene_menadzera.csv`) imaju **prednost** nad prognozom i podrazumevanim podešavanjima.
- Sestra **ne bira** odeljenje i ne prihvata pozajmice. Pozajmice predlaže sistem, a odobrava menadžer.
- Odeljenje nikad ne sme pasti ispod minimuma (broj sestara, charge nurse), ni kada pozajmljuje sestru.
- Brojke u pravilima (odnosi, limiti, odmor) su primeri i stoje u `pravila.csv` / `odeljenja.csv`, ne u kodu.
- Backend radi kao **jedan proces** (CSV nema zaključavanje).
- Ne dodavaj nove zavisnosti bez razloga; ako moraš, navedi zašto u poruci commit-a.

---

## 5. Pokretanje i testovi

- Python 3.11+, u projektnom okruženju (ne u Anaconda `base`, gde se pandas i numpy ne slažu):
  `python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt`.
- Backend: `uvicorn backend.main:app --reload` (jedan proces), Swagger na `/docs`.
- Frontend: `cd frontend && npm install && npm run dev` → http://localhost:5173 (`/api` ide na backend na portu 8000).
- Testovi: `pytest backend/tests` (API testovi rade nad kopijom `data/`).
- Pažnja: živ backend upisuje u `data/*.csv` (predlozi, odobravanja); te izmene ne commit-ovati osim ako je namerno.
- Pre commit-a pokreni testove koji postoje i javi ako nešto pada.

---

## 6. Komunikacija sa korisnikom

- Tim piše na srpskom; odgovaraj na jeziku na kom ti se korisnik obratio.
- Kada zadatak nije jasan ili se kosi sa README-om, pitaj pre nego što pišeš kod.
- Na kraju svakog zadatka: branch, commit-ovi, šta je urađeno, šta je preskočeno ili neprovereno.
