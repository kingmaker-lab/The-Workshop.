CC_GCC ?= gcc
CC_CLANG ?= clang
FLAGS=-std=c17 -Wall -Wextra -Wpedantic -Werror -pthread
SRC=exp013_r2.c argonaut.c janus.c
.PHONY: all test sanitize tsan bench live clean
all: r2-gcc r2-clang
r2-gcc: $(SRC) argonaut.h
	$(CC_GCC) $(FLAGS) -O2 -g $(SRC) -lm -o $@
r2-clang: $(SRC) argonaut.h
	$(CC_CLANG) $(FLAGS) -O2 -g $(SRC) -lm -o $@
r2-san: $(SRC) argonaut.h
	$(CC_CLANG) $(FLAGS) -O1 -g -fno-omit-frame-pointer -fsanitize=address,undefined,leak -fno-sanitize-recover=all $(SRC) -lm -o $@
r2-tsan: $(SRC) argonaut.h
	$(CC_GCC) $(FLAGS) -O1 -g -fno-omit-frame-pointer -fsanitize=thread -fno-pie -no-pie $(SRC) -lm -o $@
engine-%: ../exp013/exp009.c ../exp013/parser.inc ../exp013/aegis_guard.inc ../exp013/strategos_sched.inc ../exp013/metis_control.inc
	$(CC_GCC) $(FLAGS) -O2 -DSEED=$*u $< -o $@
test: all
	sha256sum -c hashes.sha256
	./r2-gcc test
	./r2-clang test
sanitize: r2-san
	ASAN_OPTIONS=detect_leaks=1:halt_on_error=1 UBSAN_OPTIONS=halt_on_error=1 ./r2-san test
	ASAN_OPTIONS=detect_leaks=1:halt_on_error=1 UBSAN_OPTIONS=halt_on_error=1 python3 evaluate.py synthetic --exe r2-san --quick
tsan: r2-tsan
	TSAN_OPTIONS=halt_on_error=1 ./r2-tsan test
bench: r2-gcc
	python3 evaluate.py synthetic
live: r2-gcc $(addprefix engine-,2303 2305 2307 2309 2311 2313 2315 2317 2319 2321)
	python3 evaluate.py live
clean:
	rm -f r2-gcc r2-clang r2-san r2-tsan engine-*

.PHONY: controller-audit
controller-audit:
	$(CC_GCC) $(FLAGS) -O2 test_controller.c argonaut.c janus.c -lm -o audit-gcc
	$(CC_CLANG) $(FLAGS) -O2 test_controller.c argonaut.c janus.c -lm -o audit-clang
	$(CC_CLANG) $(FLAGS) -O1 -g -fsanitize=address,undefined,leak -fno-omit-frame-pointer test_controller.c argonaut.c janus.c -lm -o audit-san
	$(CC_GCC) $(FLAGS) -O1 -g -fsanitize=thread -fno-pie -no-pie test_controller.c argonaut.c janus.c -lm -o audit-tsan
	./audit-gcc
	./audit-clang
	ASAN_OPTIONS=detect_leaks=1:halt_on_error=1 UBSAN_OPTIONS=halt_on_error=1 ./audit-san
	TSAN_OPTIONS=halt_on_error=1 ./audit-tsan
