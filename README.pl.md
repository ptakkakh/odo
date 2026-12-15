<p align="center"><img src="docs/images/icon.svg" width="80" alt="Odo"></p>
<h1 align="center">Odo</h1>

<p align="center"><a href="README.md">English</a> · <b>Polski</b></p>
<p align="center"><b>Wczesne ostrzeganie dla portfela Solana.</b><br>
Umieść kopię zapasową portfela-wabika. Odo pokaże alarm po podpisaniu nim transakcji i przygotuje plan ratunkowy z danych CoinGecko.</p>
<p align="center">
  <a href="#jak-to-wygląda">Próba</a> ·
  <a href="#jak-używamy-coingecko-api">CoinGecko</a> ·
  <a href="#jak-używamy-solany">Solana</a> ·
  <a href="#jak-decyduje-odo">Reguły</a> ·
  <a href="#uruchomienie">Uruchomienie</a> ·
  <a href="#co-zrobił-na-devnecie">Wyniki</a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Solana-Devnet-FFD128?style=for-the-badge" alt="Solana Devnet">
  <img src="https://img.shields.io/badge/Android-Expo-FFD128?style=for-the-badge" alt="Android i Expo">
  <a href="https://www.coingecko.com/en/api"><img src="https://img.shields.io/badge/Data-CoinGecko%20API-FFD128?style=for-the-badge" alt="CoinGecko API"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-FFD128?style=for-the-badge" alt="Licencja MIT"></a>
</p>

<p align="center">
  <a href="docs/images/demo.gif"><img src="docs/images/demo.webp" alt="Animowana próba Odo przedstawiająca panel, alarm, plan ratunkowy, sprawdzanie adresu i bezpieczny portfel na Androidzie." width="100%"></a>
</p>

## Jak to wygląda

<table>
  <tr>
    <td width="50%"><img src="docs/images/home.webp" alt="Panel główny"></td>
    <td width="50%"><img src="docs/images/alert.webp" alt="Alarm"></td>
  </tr>
  <tr>
    <td><b>Panel główny.</b> Zobacz, które monitorowane wabiki zostały użyte.</td>
    <td><b>Alarm.</b> Sprawdź alarm i przejdź do planu próbnego.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/plan.webp" alt="Plan ratunkowy"></td>
    <td width="50%"><img src="docs/images/vault.webp" alt="Bezpieczny portfel"></td>
  </tr>
  <tr>
    <td><b>Plan ratunkowy.</b> Sprawdź, które aktywa plan przeniósłby jako pierwsze.</td>
    <td><b>Bezpieczny portfel.</b> Zweryfikuj zapisany adres docelowy.</td>
  </tr>
</table>

1. Zbuduj aplikację Android według [instrukcji lokalnego uruchomienia](README.md#run-it-locally).
2. Na emulatorze podłącz Fake Wallet, a w menu Odo wybierz **Try the demo**.
3. Uruchom próbę i otwórz **Review rehearsal plan** po pojawieniu się alarmu. Podgląd używa przykładowych sald Mainnet, a podpisana transakcja przenosi tylko testowe SOL na Devnecie.

## Co zrobił na Devnecie

| Zdarzenie | Wynik |
|---|---|
| Transakcja podpisana kluczem podstawionego portfela | Worker wykrył ją 3 sekundy po czasie bloku w jednej udokumentowanej próbie. Szczegóły są w [tabeli wyników](README.md#what-it-did-on-devnet). |
| Próba przeniesienia środków | Aplikacja używa danych przykładowego portfela Mainnet do podglądu. Transfer w próbie dotyczy testowych SOL. |

## Jak to działa

1. Aplikacja tworzy portfel-wabik i przekazuje Workerowi jego publiczny adres.
2. Worker śledzi transakcje. Podpis z klucza wabika uruchamia alarm.
3. Plan ratunkowy pokazuje, które aktywa warto przenieść. Użytkownik sprawdza adres docelowy i podpisuje transfer w swoim portfelu.

## Jak używamy CoinGecko API

[CoinGecko API](README.md#how-coingecko-api-is-used) dostarcza dane o saldach, cenach i aktywności adresów.

## Jak używamy Solana Mobile

Worker sprawdza podpisy transakcji przez Solana RPC. Aplikacja korzysta z Mobile Wallet Adapter do połączenia z portfelem oraz podpisania wiadomości i transferu.

## Jak decyduje Odo

Wpłata na portfel-wabik oznacza aktywność. Alarm pojawia się po wykryciu transakcji podpisanej kluczem wabika. Plan ratunkowy uwzględnia wartość aktywów i koszt ich przeniesienia.

## Uruchomienie

Z katalogu repozytorium zainstaluj zależności Workera, uzupełnij `.dev.vars` i uruchom go przez Wrangler:

```bash
cd services/worker
npm ci
cp .dev.vars.example .dev.vars
npx wrangler dev
```

W drugim terminalu, z katalogu repozytorium, zbuduj aplikację na emulatorze:

```bash
cd apps/mobile
npm ci
EXPO_PUBLIC_WORKER_URL=http://10.0.2.2:8787 npx expo run:android
```

Szczegóły [testów](README.md#tests) i [zmiennych środowiskowych](README.md#environment) są w angielskiej wersji README.

## Ograniczenia

Alarm zależy od użycia wabika. Jeśli ktoś uzyska prawdziwą frazę i użyje wyłącznie jej, Odo może nie wykryć zdarzenia. Gdy push jest niedostępny, alerty pojawiają się w otwartej aplikacji.

## Repozytorium

- `apps/mobile` zawiera aplikację mobilną.
- `services/worker` zawiera API i monitoring transakcji.
- [Dowody on-chain](README.md#what-it-did-on-devnet) pozwalają sprawdzić transakcje z prób.
- [GitHub Releases](https://github.com/ptakkakh/odo/releases) publikuje wersje po przejściu CI dla tagu.

## Licencja

[MIT](LICENSE).
