import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App as AntApp, ConfigProvider } from "antd";
import ruRU from "antd/locale/ru_RU";
import dayjs from "dayjs";
import "dayjs/locale/ru";

import App from "./App";
import { AnimalProvider } from "@/hooks/useSelectedAnimal";
import "./index.css";

// Локализация dayjs — русский язык, неделя начинается с понедельника
dayjs.locale("ru");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider
      locale={ruRU}
      theme={{
        token: {
          colorPrimary: "#13c2c2", // бирюзовый — основной цвет приложения
        },
      }}
    >
      <AntApp>
        <AnimalProvider>
          <App />
        </AnimalProvider>
      </AntApp>
    </ConfigProvider>
  </StrictMode>
);
