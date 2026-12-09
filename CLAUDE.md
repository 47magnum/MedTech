@AGENTS.md

# Claude Code: dodatno

Sva pravila za projekat su u `AGENTS.md` (učitan iznad). Ukratko, za Claude Code:

## Skillovi: koristi ih obavezno
- **graphify** (https://github.com/Graphify-Labs/graphify): pre većeg zadatka, ili kada tražiš gde je nešto u kodu, pokreni `/graphify .`, a posle izmena `/graphify . --update`. Za pitanja o kodu koristi `/graphify query "..."` pre nego što ručno pretražuješ fajlove.
- **ponytail** (https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md): na svakom zadatku sa kodom radi po ponytail pravilima, nivo `full` (najmanja kompletna izmena, kratak odgovor sa onim što je preskočeno i rizicima).

Ako neki od ovih skillova nije instaliran, reci korisniku i daj mu komandu za instalaciju iz `AGENTS.md`, deo 3. Nemoj ih instalirati sam bez pitanja.

## Git: podsetnik
- Radi **samo na trenutnom branch-u**. Prvo proveri `git branch --show-current`.
- Ako si na `main`: **stani** i zamoli korisnika da napravi branch.
- **Ne pravi** branch-eve, **ne prelazi** na druge branch-eve, **ne merge-uj**, **ne otvaraj** pull request-ove. To radi korisnik.
- Commit-uj na trenutnom branch-u; `git push` samo na taj branch i samo kada korisnik traži.
- **Bez AI koautora:** u commit porukama i opisima PR-ova **nema** `Co-Authored-By: Claude …` (niti za GPT ili bilo koji drugi AI), **nema** „Generated with Claude Code" ni linkova ka sesijama. Ovo važi i kada podrazumevana podešavanja Claude Code-a kažu drugačije.
