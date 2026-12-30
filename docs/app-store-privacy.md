# App Store privacy answers

What to enter in App Store Connect, and why. Reviewed on 2026-12-26 against the code on `main`, Apple's [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) and the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) 5.1.1, 5.1.2 and 5.1.5.

## What to enter

| Field | Answer |
| --- | --- |
| Privacy Policy URL (Turkish) | `https://dodoscoding.github.io/benzin-app/privacy/` |
| Privacy Policy URL (English) | `https://dodoscoding.github.io/benzin-app/privacy/en/` |
| Do you or your third-party partners collect data from this app? | **Yes** |
| Data types | **Location → Coarse Location**, **Location → Precise Location** (only where the driver marks a police check) and **Identifiers → User ID** (a random one, for finding and sharing a car) and **Contact Info → Name** (typed when asking to join a car), nothing else |
| Used for | **App Functionality** only |
| Linked to the user's identity? | **No** |
| Used for tracking? | **No** |

The app needs no App Tracking Transparency question. `ios.privacyManifests` in `app/app.json` declares the same.

## Why not "Data Not Collected"

Apple counts data as collected when it leaves the phone and is kept for longer than it takes to answer the request. The tyre page sends the position, rounded to one decimal of a degree, to Open-Meteo, whose [terms](https://open-meteo.com/en/terms) say that its server logs may contain coordinates and are deleted after 90 days. Fewer than three decimals is Coarse Location. The page asks once (guideline 5.1.2(i)) and then sends it whenever it is opened. The "Havaya göre" scene asks its own question, and then sends it at most once an hour while the app is open. The Home Screen widgets send the place that was sent last again, at most every half hour, also while the app is closed. So the driver doesn't choose each time, and Apple's exception for optional data, which needs that, doesn't apply. Whether Apple counts a service without code in the app as a "partner" is open to reading. This takes the careful one.

## What each part of the app does

| Data | Leaves the phone? | Declare |
| --- | --- | --- |
| GPS points, trips, motion | No. The location library has no upload address set, and its own privacy manifest declares nothing collected | – |
| Rounded position, for the weather | Yes, to Open-Meteo, only after the driver agreed and with location access | Coarse Location |
| Address of a car model's photo | Yes, to CarImagery, for the 128 photos that aren't in the app | – It names a model, not the driver. See "Still open" |
| Car account keys, VIN, fuel and tyre pressures | Yes, between the phone and the maker's service, when the driver links an account, and then on opening the app | – Only while `CAR_ACCOUNTS` is off in the release. See "Before a release" |
| Text of a search for a place, with the area rounded to a whole degree | Yes, to Apple's own search (MapKit), only when the driver searches | – Apple asks to declare what we collect, not what Apple does |
| The driver's own places | No. Apple's map is told which area it shows, not what is there | – |
| End of a trip | Only when the driver opens it in Apple Maps | – |
| A shared car's records | Yes, to Google Firebase, once the driver lets someone in or joins a car. Encrypted on the phone with a key that only the invited phones have, so not readable there | – |
| Random ID of the phone, and a hash of the car's Bluetooth address | Yes, to Google Firebase, once a car's Bluetooth is paired | User ID |
| Place, time and kind of a police check the driver marks, and answers to others' | Yes, to Google Firebase, only after the driver turned it on and tapped. Everyone who turned it on sees the mark, but not the random ID behind it | Precise Location, User ID |
| Name typed when asking to join a car | Yes, to Google Firebase, until the question is answered | Name |
| Export file | Only where the driver shares it | – |
| File of a shared car, with its Bluetooth address and without positions | Only where the driver shares it | – |
| Names of audio systems, Bluetooth adapters, entries, papers | No | – |
| Crash reports, analytics, push tokens | None in the app | – |

## Before a release

- [ ] Marked police checks: guideline 1.4.4 only allows DUI checkpoints that the police published. Leave them out of an App Store build, or ask Apple first. In a build without the Firebase project they are off.
- [ ] Replace the temporary publisher name and `privacy@example.com` in both policy pages with the real ones, and remove the note below them. The name has to match the App Store account.
- [ ] Turn on GitHub Pages (**Settings → Pages → Source: GitHub Actions**), and open both addresses on a phone.
- [ ] Set `CAR_ACCOUNTS` to `false`, unless every maker in it has allowed this use in writing ([car accounts](car-accounts.md)). If it stays on, add the vehicle number and fuel data to the answers above after checking what the makers keep, and to `ios.privacyManifests`. If it goes off, take the account out of both policy pages.
- [ ] Leave `EXPO_PUBLIC_GARAGE_URL` unset, or name the host it points to in the policy.
- [ ] Read Xcode's privacy report for the archive (**Product → Archive → Generate Privacy Report**) and compare it with this page. It can't be made on Linux.
- [ ] Check that the Open-Meteo free service still fits: it is for non-commercial use only.

## Still open

- CarImagery's [privacy policy](https://carimageryapi.com/privacy) and [terms](https://carimageryapi.com/terms) could not be read during this review. If it keeps IP addresses together with the photo asked for, consider declaring that too.
- **Tüm verileri sil** doesn't notice when iOS refuses to delete what the widgets keep in the Keychain (`emptyGarage` in `FuelSnapshot.swift`), so it could report success too early.
- The location library's log is set to its most detailed level for 7 days. A release could keep less.
- The legal bases in the policy (GDPR and KVKK) have not been checked by a lawyer.

## When this changes

A new service, or new data sent to one, changes four places together: both policy pages in `site/privacy`, `ios.privacyManifests`, this page, and the answers in App Store Connect. `app/src/privacy.test.ts` fails when the code names a new host. It can't notice new data sent to a known one.
