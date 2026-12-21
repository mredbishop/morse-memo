import { createHashRouter, Navigate, redirect } from 'react-router';
import { ErrorScreen } from './components/ErrorScreen';
import { MapScreen } from './features/map/MapScreen';
import { Shell } from './Shell';
import { Root } from './Root';
import { useStore } from './store/useStore';

const onboarded = () => (useStore.getState().save.profile.onboarded ? null : redirect('/welcome'));

export const router = createHashRouter([
  {
    element: <Root />,
    errorElement: <ErrorScreen />,
    hydrateFallbackElement: <></>,
    children: [
      {
        path: '/welcome',
        lazy: async () => ({ Component: (await import('./features/onboarding/Onboarding')).Onboarding }),
      },
      {
        path: '/m/:payload',
        lazy: async () => ({ Component: (await import('./features/message/ReadMessage')).ReadMessage }),
      },
      {
        loader: onboarded,
        children: [
          {
            path: '/lesson/:lessonId',
            lazy: async () => ({ Component: (await import('./features/lesson/LessonRoute')).LessonRoute }),
          },
          {
            path: '/test-out/:unitId',
            lazy: async () => ({ Component: (await import('./features/lesson/LessonRoute')).TestOutRoute }),
          },
          {
            path: '/review',
            lazy: async () => ({ Component: (await import('./features/review/ReviewRoute')).ReviewRoute }),
          },
          {
            path: '/practice/:mode',
            lazy: async () => ({
              Component: (await import('./features/practice/PracticeMode')).PracticeMode,
            }),
          },
          {
            element: <Shell />,
            children: [
              { path: '/', element: <MapScreen /> },
              {
                path: '/practice',
                lazy: async () => ({
                  Component: (await import('./features/practice/PracticeHub')).PracticeHub,
                }),
              },
              {
                path: '/codebook',
                lazy: async () => ({ Component: (await import('./features/codebook/Codebook')).Codebook }),
              },
              {
                path: '/progress',
                lazy: async () => ({
                  Component: (await import('./features/progress/ProgressScreen')).ProgressScreen,
                }),
              },
              {
                path: '/settings',
                lazy: async () => ({
                  Component: (await import('./features/settings/SettingsScreen')).SettingsScreen,
                }),
              },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
