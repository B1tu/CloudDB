import { Outlet, ScrollRestoration, type RouteObject } from 'react-router'
import { GuestOnly, RequireAuth } from './auth/guards'
import { AppLayout } from './layouts/AppLayout'
import { AuthLayout } from './layouts/AuthLayout'
import { PublicLayout } from './layouts/PublicLayout'
import { AdminDatabaseDetailPage } from './pages/admin/AdminDatabaseDetailPage'
import { AdminDatabaseListPage } from './pages/admin/AdminDatabaseListPage'
import { AdminHomePage } from './pages/admin/AdminHomePage'
import { UserDetailPage } from './pages/admin/UserDetailPage'
import { UserListPage } from './pages/admin/UserListPage'
import { CreateDatabasePage } from './pages/databases/CreateDatabasePage'
import { DatabaseDetailPage } from './pages/databases/DatabaseDetailPage'
import { DatabaseListPage } from './pages/databases/DatabaseListPage'
import { LandingPage } from './pages/public/LandingPage'
import { LoginPage } from './pages/public/LoginPage'
import { CrashPage, ForbiddenPage, NotFoundPage } from './pages/public/MessagePages'
import { RegisterPage } from './pages/public/RegisterPage'


export const routes: RouteObject[] = [
  {
    element: (
      <>
        <Outlet />
        <ScrollRestoration />
      </>
    ),
    errorElement: <CrashPage />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <LandingPage /> },
          { path: '403', element: <ForbiddenPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <GuestOnly />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: 'databases', element: <DatabaseListPage /> },
              { path: 'databases/new', element: <CreateDatabasePage /> },
              { path: 'databases/:id', element: <DatabaseDetailPage /> },
              {
                path: 'admin',
                element: <RequireAuth role="ADMIN" />,
                children: [
                  { index: true, element: <AdminHomePage /> },
                  { path: 'users', element: <UserListPage /> },
                  { path: 'users/:id', element: <UserDetailPage /> },
                  { path: 'databases', element: <AdminDatabaseListPage /> },
                  { path: 'databases/:id', element: <AdminDatabaseDetailPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]
