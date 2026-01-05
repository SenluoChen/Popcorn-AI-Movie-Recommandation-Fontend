// 路由設定（src/routes/router.tsx）
import { createBrowserRouter } from 'react-router-dom';
import Root from './Root';
import HomePage from '../pages/HomePage';
import MovieDetail from '../pages/MovieDetail';
import SearchResultsPage from '../pages/SearchResultsPage';
import MyListPage from '../pages/MyListPage';

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Root />, // 主版面配置
    children: [
      {
        index: true, // 預設頁面
        element: <HomePage />,
      },
      {
        path: "dashboard", // 備用首頁路徑
        element: <HomePage />,
      },
      {
        path: "movie/:id",
        element: <MovieDetail />,
      },
      {
        path: "search",
        element: <SearchResultsPage />,
      },
      {
        path: "my-list",
        element: <MyListPage />,
      },
    ],
  },
]);

export default router;