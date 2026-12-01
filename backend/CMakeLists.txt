cmake_minimum_required(VERSION 3.16)
project(ProyectoAlgoritmosBackend LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(Threads REQUIRED)

add_library(traveler_core
    src/traveler/algorithms/held_karp.cpp
    src/traveler/algorithms/brute_force.cpp
    src/traveler/algorithms/nearest_neighbor.cpp
    src/traveler/algorithms/two_opt.cpp
    src/traveler/utils/validator.cpp
    src/traveler/utils/distance_matrix.cpp
    src/traveler/utils/generator.cpp
    src/traveler/services/tsp_service.cpp
    src/traveler/services/json_api.cpp
)
target_include_directories(traveler_core PUBLIC src third_party)

add_executable(proyecto_server
    src/main.cpp
    src/http_server.cpp
    src/routes.cpp
    src/traveler/traveler_routes.cpp
)

target_include_directories(proyecto_server PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/src)
target_link_libraries(proyecto_server PRIVATE Threads::Threads traveler_core)

include(CTest)
if(BUILD_TESTING)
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
