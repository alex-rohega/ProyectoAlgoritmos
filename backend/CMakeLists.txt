cmake_minimum_required(VERSION 3.16)
project(ProyectoAlgoritmosBackend LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(Threads REQUIRED)

add_executable(proyecto_server
    src/main.cpp
    src/http_server.cpp
    src/routes.cpp
    src/graph_coloring.cpp
)

target_include_directories(proyecto_server PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/src)
target_link_libraries(proyecto_server PRIVATE Threads::Threads)

if(MSVC)
    target_compile_options(proyecto_server PRIVATE /W4)
else()
    target_compile_options(proyecto_server PRIVATE -Wall -Wextra -Wpedantic)
endif()
