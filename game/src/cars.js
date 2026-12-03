// The 12 cars of Velocity GP. Every car is original, with its own top speed
// (km/h), 0-100 km/h time (seconds) and grip (1.00 = sticks hardest). No two cars
// share a colour or a stat line.

export const CARS = [
  { id: 'comet-rs', name: 'Comet RS', color: '#ff5252', topSpeedKmh: 262, accel0100: 2.6, grip: 0.92 },
  { id: 'falcon-gt', name: 'Falcon GT', color: '#40c4ff', topSpeedKmh: 258, accel0100: 2.7, grip: 0.95 },
  { id: 'vortex-s', name: 'Vortex S', color: '#7c4dff', topSpeedKmh: 254, accel0100: 2.8, grip: 0.98 },
  { id: 'aurora-x', name: 'Aurora X', color: '#69f0ae', topSpeedKmh: 250, accel0100: 2.9, grip: 1.0 },
  { id: 'titan-v8', name: 'Titan V8', color: '#ffab00', topSpeedKmh: 248, accel0100: 2.7, grip: 0.9 },
  { id: 'hornet-r', name: 'Hornet R', color: '#ffd740', topSpeedKmh: 246, accel0100: 3.0, grip: 0.93 },
  { id: 'pulsar-gt', name: 'Pulsar GT', color: '#18ffff', topSpeedKmh: 244, accel0100: 3.1, grip: 0.96 },
  { id: 'ember-s', name: 'Ember S', color: '#ff6e40', topSpeedKmh: 242, accel0100: 3.0, grip: 0.94 },
  { id: 'zephyr-turbo', name: 'Zephyr Turbo', color: '#b2ff59', topSpeedKmh: 240, accel0100: 3.2, grip: 0.97 },
  { id: 'onyx-phantom', name: 'Onyx Phantom', color: '#90a4ae', topSpeedKmh: 238, accel0100: 3.1, grip: 0.99 },
  { id: 'blaze-mk2', name: 'Blaze MK2', color: '#f50057', topSpeedKmh: 236, accel0100: 3.3, grip: 0.95 },
  { id: 'nebula-r', name: 'Nebula R', color: '#d500f9', topSpeedKmh: 232, accel0100: 3.4, grip: 0.91 },
];

/** Top speed in m/s for a car definition. */
export function carTopSpeedMs(car) {
  return car.topSpeedKmh / 3.6;
}

/** Engine acceleration in m/s^2, derived from the 0-100 km/h time. */
export function carAccel(car) {
  return 27.78 / car.accel0100;
}
