cmake_minimum_required(VERSION 3.16)
project(ProyectoAlgoritmosBackend LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(Threads REQUIRED)

option(TRAVELER_ENABLE_SANITIZERS "Instrument Traveler targets with ASan and UBSan (not for measurements)" OFF)

add_library(traveler_core
    src/traveler/algorithms/two_opt.cpp
    src/traveler/algorithms/held_karp.cpp
    src/traveler/algorithms/kenny_recursive.cpp
    src/traveler/utils/validator.cpp
    src/traveler/utils/distance_matrix.cpp
    src/traveler/utils/generator.cpp
    src/traveler/utils/numeric.cpp
    src/traveler/utils/resources.cpp
    src/traveler/services/tsp_service.cpp
    src/traveler/services/json_api.cpp
)
target_include_directories(traveler_core PUBLIC src third_party)

add_library(traveler_benchmark_lib
    src/traveler/benchmark/benchmark_config.cpp
    src/traveler/benchmark/experiment_generator.cpp
    src/traveler/benchmark/statistics.cpp
    src/traveler/benchmark/memory_tracker.cpp
    src/traveler/benchmark/csv_exporter.cpp
    src/traveler/benchmark/benchmark_runner.cpp
)
target_link_libraries(traveler_benchmark_lib PUBLIC traveler_core)
target_compile_definitions(traveler_benchmark_lib PRIVATE TRAVELER_BUILD_MODE="${CMAKE_BUILD_TYPE}" TRAVELER_SANITIZERS=$<BOOL:${TRAVELER_ENABLE_SANITIZERS}>)
add_executable(traveler_benchmark src/traveler/benchmark/benchmark_main.cpp)
target_link_libraries(traveler_benchmark PRIVATE traveler_benchmark_lib)

if(TRAVELER_ENABLE_SANITIZERS)
    if(CMAKE_CXX_COMPILER_ID MATCHES "GNU|Clang")
        target_compile_options(traveler_core PUBLIC -fsanitize=address,undefined -fno-omit-frame-pointer)
        target_link_options(traveler_core PUBLIC -fsanitize=address,undefined)
    else()
        message(FATAL_ERROR "Traveler sanitizers require GCC or Clang")
    endif()
endif()

add_executable(proyecto_server
    src/main.cpp
    src/http_server.cpp
    src/routes.cpp
    src/graph_coloring.cpp
    src/traveler/traveler_routes.cpp
)

target_include_directories(proyecto_server PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/src)
target_link_libraries(proyecto_server PRIVATE Threads::Threads traveler_core)

include(CTest)
if(BUILD_TESTING)
    add_executable(traveler_two_opt_tests tests/traveler/two_opt_tests.cpp)
    target_link_libraries(traveler_two_opt_tests PRIVATE traveler_core)
    add_test(NAME traveler_two_opt COMMAND traveler_two_opt_tests)
    add_executable(traveler_kenny_tests tests/traveler/kenny_tests.cpp)
    target_link_libraries(traveler_kenny_tests PRIVATE traveler_core)
    add_test(NAME traveler_kenny COMMAND traveler_kenny_tests)
    add_executable(traveler_stabilization_tests tests/traveler/stabilization_tests.cpp)
    target_link_libraries(traveler_stabilization_tests PRIVATE traveler_benchmark_lib)
    add_test(NAME traveler_stabilization COMMAND traveler_stabilization_tests)
    add_executable(traveler_benchmark_tests tests/traveler/benchmark_tests.cpp)
    target_link_libraries(traveler_benchmark_tests PRIVATE traveler_benchmark_lib)
    add_test(NAME traveler_benchmark_unit COMMAND traveler_benchmark_tests)
    add_test(NAME traveler_benchmark_help COMMAND traveler_benchmark --help)
    add_executable(traveler_tests tests/traveler/tsp_tests.cpp)
    target_link_libraries(traveler_tests PRIVATE traveler_core)
    add_test(NAME traveler_unit COMMAND traveler_tests)
    if(UNIX)
        add_executable(traveler_http_tests tests/traveler/http_tests.cpp)
        target_link_libraries(traveler_http_tests PRIVATE traveler_core Threads::Threads)
        add_test(NAME traveler_http COMMAND traveler_http_tests $<TARGET_FILE:proyecto_server>)
        set_tests_properties(traveler_http PROPERTIES TIMEOUT 40)
    endif()
endif()

if(MSVC)
    target_compile_options(proyecto_server PRIVATE /W4)
else()
    target_compile_options(proyecto_server PRIVATE -Wall -Wextra -Wpedantic)
    target_compile_options(traveler_core PRIVATE -Wall -Wextra -Wpedantic)
endif()
