<p align="center"><img src="docs/images/icon.svg" width="80" alt="Odo"></p>
<h1 align="center">Odo</h1>

[English](README.md) · **Polski**

Odo to wczesne ostrzeganie dla portfela Solana. Umieść kopię zapasową portfela-wabika w wybranym miejscu. Jeśli ktoś podpisze nią transakcję, aplikacja pokaże alarm i umożliwi przejrzenie planu ratunkowego opartego na danych CoinGecko.

## Próba na Devnecie

1. Zbuduj aplikację Android według [instrukcji lokalnego uruchomienia](README.md#run-it-locally).
2. Na emulatorze podłącz Fake Wallet, a w menu Odo wybierz **Try the demo**.
3. Uruchom próbę i otwórz **Review rehearsal plan** po pojawieniu się alarmu. Podgląd używa przykładowych sald Mainnet, a podpisana transakcja przenosi tylko testowe SOL na Devnecie.

## Co pokazała próba na Devnecie

| Zdarzenie | Wynik |
|---|---|
| Transakcja podpisana kluczem podstawionego portfela | Worker wykrył ją 3 sekundy po czasie bloku w jednej udokumentowanej próbie. Szczegóły są w [tabeli wyników](README.md#what-it-did-on-devnet). |
| Próba przeniesienia środków | Aplikacja używa danych przykładowego portfela Mainnet do podglądu. Transfer w próbie dotyczy testowych SOL. |

## Jak działa Odo

1. Aplikacja tworzy portfel-wabik i przekazuje Workerowi jego publiczny adres.
2. Worker śledzi transakcje. Podpis z klucza wabika uruchamia alarm.
3. Plan ratunkowy pokazuje, które aktywa warto przenieść. Użytkownik sprawdza adres docelowy i podpisuje transfer w swoim portfelu.

## CoinGecko i Solana Mobile

[CoinGecko API](README.md#how-coingecko-api-is-used) dostarcza dane o saldach, cenach i aktywności adresów. Aplikacja korzysta z [Solana Mobile](README.md#how-solana-mobile-is-used) do połączenia, podpisywania i weryfikacji portfela.

## Ograniczenia

Alarm zależy od użycia wabika. Jeśli ktoś uzyska prawdziwą frazę i użyje wyłącznie jej, Odo może nie wykryć zdarzenia. Gdy push jest niedostępny, alerty pojawiają się w otwartej aplikacji.

## Kod i wydania

- `apps/mobile` zawiera aplikację mobilną.
- `services/worker` zawiera API i monitoring transakcji.
- [Dowody on-chain](README.md#what-it-did-on-devnet) pozwalają sprawdzić transakcje z prób.
- [GitHub Releases](https://github.com/ptakkakh/odo/releases) publikuje wersje po przejściu CI dla tagu.
