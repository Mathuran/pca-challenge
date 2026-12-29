"""What the operator should do about each kind of finding."""

NEXT_STEPS = {
    "no charge found": "Check the terminal for a declined or unsent charge. If there is none, "
                       "call customer {customer} to collect {amount}.",
    "no refund found": "Ask the processor whether a refund was sent. If not, issue {amount} "
                       "to customer {customer}.",
    "batch missing from the file": "Ask the processor for this store's batch, then load it.",
    "one of these, same customer": "Call customer {customer}: was this one visit rung up twice, or two "
                                   "sales with {amount} still owed?",
    "one of these, different customers": "Open both repair orders and find the card slip. Call only the "
                                         "customer whose charge is missing ({customer}).",
    "appears charged twice": "Confirm both charges with the processor, then refund {amount} "
                             "to customer {customer}.",
    "charged twice, refunded": "Book the fee as an expense, or ask the processor to return it.",
    "refunded twice": "Confirm both refunds with the processor, then recover {amount} "
                      "from customer {customer}.",
    "same refund paid twice?": "Check both receipts for customer {customer}. If it is one refund, "
                               "recover {amount}.",
    "underpaid": "Compare the card slip with the repair order. If the receipt is right, "
                 "call customer {customer} to collect {amount}. If not, correct the receipt.",
    "overcharged": "Compare the card slip with the repair order. If the receipt is right, "
                   "refund {amount} to customer {customer}.",
    "refunded too much": "Compare the refund slip with the receipt, then recover {amount} or correct "
                         "the receipt.",
    "refunded too little": "Compare the refund slip with the receipt. Customer {customer} may be "
                           "owed {amount}.",
    "settled at the wrong store": "Confirm which store made the sale, then move {amount} between stores. "
                                  "Check why the terminal used the other merchant ID.",
    "matched by inference": "Find the processor slip and confirm it belongs to this receipt.",
    "refund with no receipt": "Ask who approved the refund to customer {customer}, then write the refund "
                              "receipt for {amount}.",
    "refund went to another card": "Hold this for a manager. Confirm with customer {customer} which card "
                                   "was refunded.",
    "different card number": "Compare the card slip with the receipt for customer {customer}.",
    "settled late": "Nothing to do.",
    "sale reversed in the books": "Ask why the sale was reversed. If the work was done, customer "
                                  "{customer} may still owe {amount}.",
    "sale and refund, different customers": "Open both repair orders. If they are unrelated, one customer "
                                            "was never charged and the other never refunded.",
    "not settled yet": "Nothing yet. Load the next processor file.",
    "no receipt": "Pull the slip and terminal log to see who rang it up. If a sale is found, book it. "
                  "If nobody recognises it, treat it as possible misuse and involve a manager.",
    "receipt is older than the files": "Look up the older receipt and confirm the amount.",
    "surcharge not on the receipts": "Confirm the store adds this fee and decide which account {amount} "
                                     "belongs in.",
    "receipt changed after the fact": "Ask who changed it and why, and keep the slip.",
    "wrong fee": "Compare with the processor contract and ask for a correction.",
    "deposit missing": "Call the processor with the batch number and ask when {amount} was sent.",
    "deposited to the wrong account": "Move {amount} to the right account and ask the processor to fix "
                                      "the account on file.",
    "deposit does not equal batch": "Ask the processor what explains the {amount} difference: a hold, "
                                    "a fee or an error.",
    "deposit with no batch": "Ask the processor which batch this pays.",
    "deposit not due yet": "Nothing yet. Load the next bank file.",
    "deposited late": "Nothing to do.",
    "chargeback open": "Send the signed slip and repair order to the processor before the deadline.",
    "chargeback won back": "Nothing to do.",
    "chargeback in the wrong account": "Move {amount} between the stores' accounts.",
    "cash and checks do not tie": "Count the deposit slip against the receipts for that day.",
    "cash and checks not due yet": "Nothing yet. Load the next bank file.",
    "counter deposit with no receipts": "Find the deposit slip and the sales behind it.",
    "unrecognised bank line": "Identify this line and add a rule for it.",
    **{f"card money on a {tender} receipt": "Compare the slip with the receipt. The sale may be booked "
                                            "under the wrong payment type." for tender in ("cash", "check")},
}
