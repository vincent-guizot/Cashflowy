import { getRecords, saveRecord, removeRecord } from "./records";
export const profileService = {
  list: () => getRecords("profile"),
  save: (record) => saveRecord("profile", record),
  remove: (id) => removeRecord("profile", id),
};
