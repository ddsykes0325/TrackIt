# FedEx and UPS tracking

TrackIt uses a local Python server to request carrier status. Use credentials for developer apps that have FedEx Basic Integrated Visibility or UPS Tracking enabled. Each carrier can be configured independently.

Set the following environment variables in the terminal that starts the server. Keep the values in your local environment.

| Carrier | Environment variables |
| --- | --- |
| FedEx | `FEDEX_CLIENT_ID`, `FEDEX_CLIENT_SECRET` |
| UPS | `UPS_CLIENT_ID`, `UPS_CLIENT_SECRET` |

From the TrackIt prototype directory, run `python server.py` and open [TrackIt on the local server](http://127.0.0.1:8000/). The server uses the carriers’ sandbox endpoints by default. For real shipments, set `TRACKIT_CARRIER_MODE=production` and use production credentials before starting the server.

Open a shipped claim under **My Reports → Item claims** and select **Check shipment status**. The status comes from the carrier. **Mark as returned** remains a separate action to confirm the claimant has received the item.

The server address has its own browser storage. Claims created in a previously opened `file://` tab will need to be entered again in the server version for testing. The tracking lookup is read-only and runs on the local machine.

[FedEx Tracking API](https://developer.fedex.com/api/en-sc/catalog/track/v1/docs.html) · [UPS Tracking API](https://github.com/UPS-API/api-documentation/blob/main/Tracking-Ready.yaml)
