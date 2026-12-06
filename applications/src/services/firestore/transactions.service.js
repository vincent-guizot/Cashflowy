import { getRecords, saveRecord, removeRecord } from "./records";
export const transactionsService = {
  list: (filters) => getRecords("transactions", filters),
  save: (record) => saveRecord("transactions", record),
  remove: (id) => removeRecord("transactions", id),
};
