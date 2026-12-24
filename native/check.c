/* Lightweight Blood XR host check. No compositor or platform runtime required.
 * Use the real salon ABI to complete a booking and step a stereo input stream.
 * Constants in abi.h are generated directly from Blood XR by check.mjs. */
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include "abi.h"

extern int32_t blood_thread_enter(void);
extern void blood_thread_leave(void);
extern int32_t blood_cdylib_last_trap(void);
extern const char *blood_last_trap_msg(void);

extern uint64_t bxr_boot(uint32_t *, size_t);
extern void bxr_free(uint64_t);
extern void bxr_frame(uint64_t, float *, size_t, uint32_t *, size_t, float *,
                      size_t, uint32_t *, size_t, uint32_t *, size_t, float *, size_t);
extern uint32_t salon_mesh(uint64_t, uint32_t, float, uint32_t);
extern void salon_offer(uint64_t, uint32_t, uint32_t, int32_t, int32_t, uint32_t,
                        float *, size_t);
extern int32_t salon_touch(uint64_t, const float *, size_t);
extern void salon_controls(uint64_t, const float *, size_t);
extern void salon_report(uint64_t, float *, size_t, float *, size_t);
extern void salon_grade(uint64_t, float *, size_t);
extern void salon_settle(uint64_t, float *, size_t);

#define CHECK(cond) do { if (!(cond)) { \
  fprintf(stderr, "%s failed at line %d. %s\n", #cond, __LINE__, \
    blood_cdylib_last_trap() ? blood_last_trap_msg() : ""); return 1; \
} } while (0)

static void eye(float *p, float x) {
  p[0] = p[5] = p[10] = p[15] = 1.f;
  p[12] = -x;
  p[13] = -1.34f;
  p[16] = p[21] = 1.f;
  p[26] = -1.001251f;
  p[27] = -1.f;
  p[30] = -.050031f;
}

int main(void) {
  blood_thread_enter();
  uint32_t cfg[CFG_WORDS] = {0};
  uint64_t h = bxr_boot(cfg, CFG_WORDS);
  CHECK(!blood_cdylib_last_trap() && cfg[CFG_VERSION] == VERSION);
  CHECK(cfg[CFG_TARGET_HZ] == 90);
  CHECK((cfg[CFG_WANTS] & (WANT_VR | WANT_HANDS)) == (WANT_VR | WANT_HANDS));
  size_t ni = cfg[CFG_MAX_INSTANCES] * INSTANCE_STRIDE;
  size_t nd = cfg[CFG_MAX_DRAWS] * DRAW_STRIDE;
  size_t ne = cfg[CFG_MAX_EVENTS] * EVENT_STRIDE;
  float *instances = calloc(ni, sizeof(float));
  uint32_t *draws = calloc(nd, sizeof(uint32_t)), *events = calloc(ne, sizeof(uint32_t));
  float *data = calloc(FIBER_WORDS, sizeof(float));
  CHECK(instances && draws && events && data);
  for (uint32_t i = 0; i <= 5; ++i) salon_mesh(h, i, 1.f, 36);
  float results[128] = {0};
  salon_offer(h, 0, 1, -1, -1, 1, results, 128);
  CHECK(results[2] == 0 && results[3] == 0 && results[12] == 3);
  float control[128] = {0,1.34f,0,.65f,1,0,0,2,0,1,1};
  uint32_t output[OUT_WORDS] = {0};
  float env[ENV_WORDS] = {0}, feedback[160] = {0};
  float stroke[15] = {5,-1,1,0,0,0,.03f,0,0xb35b32,1,0,0,0,0,1};
  for (int n = 0; n < 300; ++n) {
    if (n == 1 || n == 50 || n == 120) {
      stroke[0] = n == 1 ? 5 : n == 50 ? 17 : 8;
      stroke[7] = .42f;
      stroke[9] = n == 120 ? 1 : 0;
      CHECK(salon_touch(h, stroke, 15) == 384);
    }
    float input[IN_WORDS] = {0};
    input[IN_MODE] = MODE_VR;
    input[IN_VIEW_COUNT] = 2;
    input[IN_REFRESH_HZ] = 90;
    input[IN_TIME] = n / 90.f;
    input[IN_DT] = 1.f / 90.f;
    input[IN_HEAD + 1] = 1.34f;
    input[IN_HEAD + 6] = 1.f;
    eye(input + IN_VIEWS, -.032f);
    eye(input + IN_VIEWS + VIEW_STRIDE, .032f);
    control[0] = sinf(input[IN_TIME]);
    salon_controls(h, control, 128);
    bxr_frame(h, input, IN_WORDS, output, OUT_WORDS, instances, ni,
              draws, nd, events, ne, env, ENV_WORDS);
    CHECK(!blood_cdylib_last_trap());
    CHECK(output[OUT_INSTANCES] > 0 && output[OUT_DRAWS] > 0);
    salon_report(h, data, FIBER_WORDS, feedback, 160);
    CHECK(!blood_cdylib_last_trap() && isfinite(feedback[0]));
    for (size_t i = 0; i < FIBER_WORDS; ++i) CHECK(isfinite(data[i]));
    control[9] = 0;
  }
  salon_grade(h, results, 128);
  CHECK(results[6] == 100);
  salon_settle(h, results, 128);
  CHECK(results[6] == 107);
  salon_settle(h, results, 128);
  CHECK(results[6] == 0);
  bxr_free(h);
  CHECK(!blood_cdylib_last_trap());
  blood_thread_leave();
  free(instances); free(draws); free(events); free(data);
  printf("Blood XR ABI %u, 300 stereo frames, %u draws. Career 100/100, paid $107 once.\n",
         cfg[CFG_VERSION], output[OUT_DRAWS]);
  return 0;
}
