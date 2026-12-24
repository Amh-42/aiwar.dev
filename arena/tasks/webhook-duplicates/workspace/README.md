# Webhook handler

balance(events) returns the total credit in cents for a list of events, each
{"id": str, "amount": int}. The provider may deliver the same event id more
than once. Each id counts once.

Run the tests: python3 test_handler.py
