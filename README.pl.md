# Odo

[English](README.md) · **Polski**

Odo to wczesne ostrzeganie dla portfela Solana. Umieść kopię zapasową portfela-wabika w wybranym miejscu. Jeśli ktoś podpisze nią transakcję, aplikacja pokaże alarm i umożliwi przejrzenie planu ratunkowego opartego na danych CoinGecko.

## Próba na Devnecie

1. Zbuduj aplikację Android według [instrukcji lokalnego uruchomienia](README.md#run-it-locally).
2. Na emulatorze podłącz Fake Wallet, a w menu Odo wybierz **Try the demo**.
3. Uruchom próbę i otwórz **Review rehearsal plan** po pojawieniu się alarmu. Podgląd używa przykładowych sald Mainnet, a podpisana transakcja przenosi tylko testowe SOL na Devnecie.

## Kod i wydania

- `apps/mobile` zawiera aplikację mobilną.
- `services/worker` zawiera API i monitoring transakcji.
- [Dowody on-chain](README.md#proof) pozwalają sprawdzić transakcje z prób.
- [GitHub Releases](https://github.com/ptakkakh/odo/releases) publikuje wersje po przejściu CI dla tagu.
