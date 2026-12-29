interface StepInput {
  amount: string
}

const nothingToDo = () => 'Nothing to do.'
const loadNextBankFile = () => 'Nothing yet. Load the next bank file.'

export const BANK_FINDING_KINDS = {
  deposit_missing: {
    title: 'Deposit missing',
    step: ({ amount }: StepInput) =>
      `Call the processor with the batch number and ask when ${amount} was sent.`,
  },
  deposit_wrong_account: {
    title: 'Deposited to the wrong account',
    step: ({ amount }: StepInput) =>
      `Move ${amount} to the right account and ask the processor to fix the account on file.`,
  },
  deposit_different: {
    title: 'Deposit does not equal batch',
    step: ({ amount }: StepInput) =>
      `Ask the processor what explains the ${amount} difference: a hold, a fee or an error.`,
  },
  deposit_without_batch: {
    title: 'Deposit with no batch',
    step: () =>
      'Check that the processor file for the days before it is loaded. If it is, ask the processor which batch this pays.',
  },
  deposit_not_due: { title: 'Deposit not due yet', step: loadNextBankFile },
  deposit_late: { title: 'Deposited late', step: nothingToDo },
  bank_file_missing: {
    title: 'No bank file for this day',
    step: () => 'Load the bank file that covers this day.',
  },
  chargeback_open: {
    title: 'Chargeback open',
    step: () => 'Send the signed slip and repair order to the processor before the deadline.',
  },
  chargeback_won: { title: 'Chargeback won back', step: nothingToDo },
  chargeback_wrong_account: {
    title: 'Chargeback in the wrong account',
    step: ({ amount }: StepInput) => `Move ${amount} between the stores' accounts.`,
  },
  cash_different: {
    title: 'Cash and checks do not tie',
    step: () => 'Count the deposit slip against the receipts for that day.',
  },
  cash_not_due: { title: 'Cash and checks not due yet', step: loadNextBankFile },
  cash_without_receipts: {
    title: 'Counter deposit with no receipts',
    step: () =>
      "Check that the store's cashiering file for that day is loaded. If it is, find the deposit slip and the sales behind it.",
  },
  unrecognized_bank_line: {
    title: 'Unrecognized bank line',
    step: () => 'Identify this line and add a rule for it.',
  },
}
