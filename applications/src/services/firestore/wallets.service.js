import { getRecords, saveRecord, removeRecord } from "./records";
export const walletsService = {
  list: () => getRecords("wallets"),
  save: (record) => saveRecord("wallets", record),
  remove: (id) => removeRecord("wallets", id),
};
