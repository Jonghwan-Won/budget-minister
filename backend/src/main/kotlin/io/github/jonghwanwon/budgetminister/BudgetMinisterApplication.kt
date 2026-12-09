package io.github.jonghwanwon.budgetminister

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication

@SpringBootApplication
class BudgetMinisterApplication

fun main(args: Array<String>) {
    runApplication<BudgetMinisterApplication>(*args)
}
