// Freestanding C++17. All distances are fractions of the hero's width/height.
// A short integration step keeps the same damped response on slow displays.
struct Spring {
  double position;
  double velocity;

  void move(double goal, double stiffness, double drag, double time) {
    while (time > 0) {
      const double dt = time < 1.0 / 120 ? time : 1.0 / 120;
      velocity += ((goal - position) * stiffness - velocity * drag) * dt;
      position += velocity * dt;
      time -= dt;
    }
  }
};

static Spring cameraX, cameraY, pull;
static double elapsed;
static Spring focus[3], lens[3];
static int current;

extern "C" {
void begin_scene(int index) {
  current = index;
  elapsed = 0;
}

void advance(double dt, double mouseX, double mouseY, double swipe, int play) {
  dt = dt < 0 ? 0 : dt > 0.08 ? 0.08 : dt;
  if (play) {
    elapsed += dt;
    cameraX.move(mouseX, 56, 15, dt);
    cameraY.move(mouseY, 56, 15, dt);
  }
  // Smoothstep for a slow push-in that comes to rest before the next cut.
  const double t = elapsed < 8 ? elapsed / 8 : 1;
  const double progress = t * t * (3 - 2 * t);
  for (int i = 0; i < 3; ++i) {
    focus[i].move(i == current ? 1 : 0, 110, 16, dt);
    lens[i].move(i == current ? progress : 0, 48, 14, dt);
  }
  pull.move(swipe, 320, 31, dt);
}

double camera_x() { return cameraX.position * 0.007 + pull.position * 0.015; }
double camera_y() { return cameraY.position * 0.007; }
double zoom(int i) { return 1.01 + 0.06 * lens[i].position; }
double emphasis(int i) { return focus[i].position; }
double timeline() { return elapsed / 8; }
double offset() { return pull.position; }

int direction(double delta, double velocity) {
  const double distance = delta + 0.12 * velocity;
  return distance < -0.1 ? 1 : distance > 0.1 ? -1 : 0;
}
}
