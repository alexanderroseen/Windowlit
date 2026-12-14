# Windowlit

**Your home in live 3D for Home Assistant.** / **Ditt hem i levande 3D för Home Assistant.**

See which rooms are lit, what needs your attention and who is home – in a 3D model of your own house, a 2D plan or a quick card. Three cards: `custom:windowlit-card` (3D), `custom:windowlit-quick-card` (the everyday essentials) and `custom:windowlit-adjust-card` (adjust the light).

Se vilka rum som lyser, vad som behöver dig och vem som är hemma – i en 3D-modell av ditt eget hus, en planvy eller ett snabbkort.

| 3D in the evening / 3D på kvällen | 2D plan / Planvyn |
|---|---|
| ![The 3D card in the evening: a two-room demo flat with three lit rooms and the Control panel](bilder/3d-kvall.png) | ![The same flat as a 2D plan seen from above, lit rooms marked](bilder/2d-plan.png) |
| **Quick card / Snabbkortet** | **Phone / Telefon** |
| ![The quick card: the floor plan with lit rooms and the home status below](bilder/snabbkort.png) | ![The 3D card on a 375 px wide phone](bilder/telefon.png) |

*The pictures show the built-in demo flat (`demo: { hus: lagenhet-2rok }`), not a real home. / Bilderna visar det inbyggda demohuset, inget riktigt hem.*

## Install / Installera
HACS → Custom repositories → `https://github.com/alexanderroseen/Windowlit`, category *Integration* → restart Home Assistant → Add integration *Windowlit*.

Get started: `demohus/KOM-IGANG.md`. License: MIT.

## MQTT mode – use a read-only account / MQTT-läget – använd ett läskonto
The card can read your home over MQTT instead of Home Assistant (`mqtt:` in the card config). The username and password are then stored in the card config, which everyone who can open the dashboard can read. Create a separate broker account that can only read the topics the card needs – never use your admin account.

Kortet kan läsa hemmet via MQTT i stället för Home Assistant (`mqtt:` i kortets inställningar). Användarnamn och lösenord står då i kortets inställningar, som alla som kan öppna dashboarden kan läsa. Skapa ett eget konto i brokern som bara får läsa de ämnen kortet behöver – använd aldrig ditt adminkonto.
