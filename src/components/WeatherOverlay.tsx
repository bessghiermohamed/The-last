import type { WorldWeather } from '../game/types';

interface WeatherOverlayProps {
  weather: WorldWeather;
}

const RAIN_DROPS = [
  { left: '4%', delay: '0s', dur: '1.35s', height: '46px' },
  { left: '11%', delay: '-0.6s', dur: '1.1s', height: '38px' },
  { left: '18%', delay: '-0.25s', dur: '1.45s', height: '54px' },
  { left: '26%', delay: '-0.9s', dur: '1.2s', height: '42px' },
  { left: '33%', delay: '-0.4s', dur: '1.3s', height: '50px' },
  { left: '41%', delay: '-1.1s', dur: '1.15s', height: '40px' },
  { left: '49%', delay: '-0.15s', dur: '1.4s', height: '56px' },
  { left: '57%', delay: '-0.75s', dur: '1.18s', height: '44px' },
  { left: '64%', delay: '-0.5s', dur: '1.38s', height: '48px' },
  { left: '72%', delay: '-0.95s', dur: '1.22s', height: '40px' },
  { left: '80%', delay: '-0.3s', dur: '1.42s', height: '52px' },
  { left: '88%', delay: '-0.85s', dur: '1.16s', height: '44px' },
  { left: '95%', delay: '-0.2s', dur: '1.32s', height: '46px' },
];

const SHARD_STREAKS = [
  { left: '6%', delay: '0s', dur: '2.1s' },
  { left: '19%', delay: '-0.9s', dur: '1.75s' },
  { left: '31%', delay: '-0.3s', dur: '2.3s' },
  { left: '44%', delay: '-1.2s', dur: '1.85s' },
  { left: '58%', delay: '-0.55s', dur: '2.05s' },
  { left: '71%', delay: '-1.4s', dur: '1.9s' },
  { left: '83%', delay: '-0.7s', dur: '2.2s' },
  { left: '93%', delay: '-0.25s', dur: '1.8s' },
];

export function WeatherOverlay({ weather }: WeatherOverlayProps) {
  if (weather === 'clear') return null;

  return (
    <div
      aria-hidden="true"
      data-weather={weather}
      className="fixed inset-0 z-[1] overflow-hidden pointer-events-none"
    >
      {weather === 'blue_rain' ? (
        <>
          <div className="absolute inset-0 bg-[#0A254B]/18" />
          {RAIN_DROPS.map((drop, i) => (
            <span
              key={i}
              className="absolute -top-20 w-[1.5px] bg-gradient-to-b from-transparent via-[#7AC6FF]/55 to-[#BFE4FF]/75 animate-weather-rain"
              style={
                {
                  left: drop.left,
                  height: drop.height,
                  '--dur': drop.dur,
                  '--delay': drop.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </>
      ) : null}

      {weather === 'charged_mist' ? (
        <>
          <div className="absolute inset-0 bg-[#0C2B36]/22" />
          <div
            className="absolute -inset-x-[20%] top-[12%] h-[42vh] rounded-full bg-[#68D8C2]/12 blur-3xl animate-weather-mist"
            style={{ '--dur': '18s' } as React.CSSProperties}
          />
          <div
            className="absolute -inset-x-[20%] bottom-[8%] h-[36vh] rounded-full bg-[#4EA8FF]/12 blur-3xl animate-weather-mist-reverse"
            style={{ '--dur': '22s' } as React.CSSProperties}
          />
        </>
      ) : null}

      {weather === 'shard_storm' ? (
        <>
          <div className="absolute inset-0 bg-[#1B1633]/24" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(229,184,92,0.14),transparent_55%)]" />
          {SHARD_STREAKS.map((s, i) => (
            <span
              key={i}
              className="absolute -top-16 w-[2px] h-14 bg-gradient-to-b from-transparent via-[#F0CB75]/65 to-[#7EC4FF]/80 animate-weather-shard"
              style={
                {
                  left: s.left,
                  '--dur': s.dur,
                  '--delay': s.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </>
      ) : null}
    </div>
  );
}
