# Mitsubishi Climate Card

A Home Assistant dashboard card for Mitsubishi Heavy Industries air conditioners with the WF-RAC Wi-Fi module. It looks like the touch display [mitsubishi-climate-display](https://github.com/yannick80/mitsubishi-climate-display), which follows the RC-ES1 wired remote.

![Heating, cooling, off, fault, preheating and the menu](docs/preview.png)

- **Main view:** mode, room temperature, setpoint and fan speed. Keys for fan, setpoint down and up (0.5 °C), on/off and the menu.
- **What the unit is doing** stands beside the mode: *idle* (on, but the compressor is not called for), *preheat* (fan held back until the coil is warm), *defrost*.
- **Menu:** mode, fan speed, both vanes, 3D auto, indoor and outdoor temperature, compressor, energy of the current run, fault code.
- Several taps go out as one command after a second. Changed values are yellow until the air conditioner confirms them.
- German and English, following your Home Assistant language. A tap on the temperature opens Home Assistant's own dialog.

It needs the integration [Mitsubishi-WF-RAC-Integration](https://github.com/blues-sechseck/Mitsubishi-WF-RAC-Integration) (`mitsubishi_wf_rac`) and Home Assistant 2026.8 or newer. It is not for Mitsubishi **Electric** units.

<!-- ha-marketplace:exclude-start -->
## Installation

### Home Assistant 2026.11 and newer (Marketplace)

[![Open Marketplace repository on My Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=yannick80&repository=ha-mitsubishi-climate-card&category=plugin)

Or go to **Settings** > **Marketplace** > **Add from link**, enter `https://github.com/yannick80/ha-mitsubishi-climate-card` (type **Dashboard**), install, and reload the browser.

### Home Assistant 2026.10 and older (HACS)

[![Open in HACS on My Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yannick80&repository=ha-mitsubishi-climate-card&category=plugin)

In HACS, add `https://github.com/yannick80/ha-mitsubishi-climate-card` as a custom repository of type **Dashboard**, download it, and reload the browser.

### Manual installation

1. Download `mitsubishi-climate-card.js` from the [latest release](https://github.com/yannick80/ha-mitsubishi-climate-card/releases/latest) to `config/www/`.
2. Under **Settings** > **Dashboards** > three dots > **Resources**, add `/local/mitsubishi-climate-card.js?v=0.3.0` as **JavaScript module**.
3. Reload the browser. Raise the `?v=` number after each update.
<!-- ha-marketplace:exclude-end -->

## Configuration

```yaml
type: custom:mitsubishi-climate-card
entity: climate.living_room
name: Living room      # optional, small text above the display
heating: climate.living_room_radiator  # optional, top left corner
co2: sensor.living_room_co2            # optional, top right corner
background: theme                      # optional, black (default) or theme
```

The card finds the unit's other entities (outdoor temperature, fault, energy, compressor, 3D auto) by itself, also when you have renamed them. What is missing or disabled is left out.

### Room climate in the corners

`heating` shows the actual and target temperature of the room's own heating (any `climate` entity), `co2` the value of a CO₂ sensor. Both are display only; a tap opens Home Assistant's dialog for that entity.

| CO₂ | Corner |
|---|---|
| below 1000 ppm | green number |
| from 1000 ppm | orange number |
| from 1400 ppm | filled orange, *Air room* |
| from 2000 ppm | filled red, *Air room* |

The big temperature stays the air conditioner's own reading, so it can differ from the thermostat's.

### Background

The card is black like the display. With `background: theme` it takes the card background of your Home Assistant theme, also a transparent one, and the text colours follow the theme in light and dark mode.

The card scales with its width and keeps the proportions of the display.

The setpoint goes from 18 to 30 °C. The integration also offers lower and higher values, but those belong to the unit's away mode.

## Credits and license

MIT License, see [LICENSE](LICENSE). The embedded fonts Inter and Nunito are under the SIL Open Font License, see [LICENSE-fonts.txt](LICENSE-fonts.txt). Not affiliated with Mitsubishi Heavy Industries.

`docs/demo.html` shows the card with a simulated air conditioner, without Home Assistant.
