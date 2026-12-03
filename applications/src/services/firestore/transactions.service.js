import { getRecords, saveRecord, removeRecord } from "./records";
export const transactionsService = {
  list: () => getRecords("transactions"),
  save: (record) => saveRecord("transactions", record),
  remove: (id) => removeRecord("transactions", id),
};
