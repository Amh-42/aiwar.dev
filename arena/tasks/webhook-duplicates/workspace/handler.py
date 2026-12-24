def balance(events):
    total = 0
    for event in events:
        total += event["amount"]
    return total
