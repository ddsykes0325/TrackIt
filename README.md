# TrackIt

TrackIt is a lost-and-found web app prototype. It helps people report missing belongings, search for found items, and arrange returns.

## Run locally

Open `index.html` in a browser for the browser-only prototype. It includes sample listings and bundled photos.

For account creation, sign-in, and in-app carrier status, run the local Python server from the repository root:

```sh
python server.py
```

Open [TrackIt locally](http://127.0.0.1:8000/). The server uses the Python standard library. See [Shipment tracking setup](SHIPMENT-TRACKING.md) for FedEx and UPS credentials.

## What you can try

- Submit a lost or found report with a photo, a public area, and an optional private location.
- Search, sort, and filter photo-backed listings, then open an item’s details.
- Track a claim, arrange a police station pickup, or record a shipment with FedEx or UPS.
- Print a report or save it as a PDF.
- Create and sign in to a local account through the Python server.

Reports, claims, feedback, and demo messages stay in browser storage. Accounts are stored on the local server. The file preview and local server use separate browser storage. The email signup and messaging flows demonstrate local saving.

Built by David Sykes.
