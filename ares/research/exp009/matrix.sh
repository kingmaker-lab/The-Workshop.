#!/bin/sh
set -eu
bin=$1; rounds=$2; subset=${3:-all}
printf 'model,mode,scenario,connections,req_ok,req_s,mib_s,p50_us,p95_us,p99_us,clock_calls,recv_calls,send_calls,wait_calls,epoll_ctl,pause,resume,deadline_closed,peer_closed,rx_eagain,tx_eagain,short_writes,injected,tx_peak,fd_open,fd_close,rss_kib,conn_bytes,threads,slot_mean_ms,server_req,fault_trace,admission_exp,rx_exp,tx_exp,queue_mean_ms,tick_reuses,loop_clocks,max_scan_ns,started,turns,yields,max_work,max_req,max_ops,sweeps,proactive_evictions,adjustments,decisions,decision_ns,min_scale,max_scale,recommend_event,recommend_pool,metis_samples,metis_windows,steals,jobs,metis_cost_max_milli,metis_p99_max_ns,round\n'
for r in $(seq 1 "$rounds"); do
 for m in 2 3 4 5; do
  for s in 0 1 2 3 4 5 6 7; do
   if [ "$subset" = threads ] && { [ "$m" -ne 2 ] && [ "$m" -ne 5 ]; }; then continue; fi
   for i in 0 1 2; do
    g=$(((i+r-1)%3+1))
    out=$($bin "$m" "$g" "$s")
    printf '%s,%s\n' "$out" "$r"
   done
  done
 done
 done
