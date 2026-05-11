import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./authSlice";
import dataReducer from "./dataSlice";
import downloadReducer from "./downloadSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    data: dataReducer,
    downloads: downloadReducer,
  },
});


